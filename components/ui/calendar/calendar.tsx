/**
 * Calendar — a month of days, for picking one, several, or a range.
 *
 * ```tsx
 * const [day, setDay] = useState<Date>();
 *
 * <Calendar mode="single" selected={day} onSelect={setDay} />
 * ```
 *
 * The grid always draws six rows (filling spares with neighbouring months'
 * days) so paging never changes the calendar's height.
 *
 * There are no CSS pseudo-classes here, so each cell draws its own slice of
 * the range band behind its number: a day fully fills its slice, an end fills
 * only the half toward the range (so its disc sits on top of the band, not
 * beside it), and corners round only at a true range end or a row edge (so a
 * weekend-spanning range closes off Saturday and reopens Sunday).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppState,
  Pressable,
  ScrollView,
  View,
  type ViewProps,
} from "react-native";
import { tv } from "tailwind-variants";
import { useCSSVariable } from "uniwind";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/components/ui/icons";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/cn";
import { Popover } from "@/components/ui/popover";
import {
  addCalendarMonths,
  calendarDayNumber,
  calendarLongDate,
  calendarMonthLabel,
  calendarMonthNames,
  calendarParts,
  clampDate,
  isAfter,
  isBefore,
  isSameCalendarMonth,
  isSameDay,
  isWithin,
  localeWeekStart,
  monthGrid,
  normalizeWeekStart,
  resolveCalendar,
  startOfCalendarMonth,
  startOfDay,
  weekdayNames,
  type CalendarSystem,
  type DateLocale,
} from "@/lib/date";

export type CalendarMode = "single" | "multiple" | "range";
export type CalendarCaptionLayout = "label" | "dropdown";

/** A range under construction: `to` is undefined between the two taps. */
export interface DateRange {
  from: Date;
  to?: Date;
}

/**
 * What a `mode` selects. Written as a map so the root, the parts and the
 * caller all read the same association rather than each casting their own way.
 */
export interface CalendarSelection {
  single: Date | undefined;
  multiple: Date[];
  range: DateRange | undefined;
}

/**
 * Which days cannot be picked. A list, a span, or a rule — a rule because
 * "no weekends" and "not in the past" are the two most common cases and
 * neither can be written as a list that stays right tomorrow.
 */
export type CalendarDisabled =
  | Date[]
  | { from: Date; to: Date }
  | ((date: Date) => boolean);

/**
 * Corner radius of a day/band. A number, not a class, because the band's four
 * corners are set independently per flag below — no single `rounded-*` fits.
 */
const DAY_RADIUS = 8;

const calendarVariants = tv({
  slots: {
    root: "gap-3",
    header: "h-10 flex-row items-center justify-between gap-2",
    nav: "h-8 w-8 items-center justify-center rounded-full",
    caption: "flex-1 flex-row items-center justify-center gap-1",
  },
  variants: {
    /** Draw the calendar's own panel, for one standing on the page. */
    bordered: {
      true: { root: "rounded-3xl border border-border bg-card p-3" },
    },
  },
  defaultVariants: {
    bordered: true,
  },
});

const dayVariants = tv({
  slots: {
    cell: "h-10 flex-1 items-center justify-center",
    /** The range band, drawn behind the number so it can run cell to cell. */
    band: "absolute inset-y-0.5 bg-accent",
    /**
     * The fill on a selected day, or the ring on today. Square-ish, not round —
     * a circle only touches the band beside it at one point, so a range reads
     * as beads on a string.
     */
    disc: "h-9 w-9 items-center justify-center rounded-lg",
    label: "text-sm",
  },
  variants: {
    selected: {
      true: { disc: "bg-primary", label: "text-primary-foreground" },
    },
    today: { true: { disc: "border border-primary", label: "text-primary" } },
    outside: { true: { label: "text-muted-foreground/40" } },
    disabled: { true: { label: "text-muted-foreground/30" } },
    /** A ruled-out day inside a range still sits on it, but faintly. */
    fadedBand: { true: { band: "opacity-40" } },
  },
  compoundVariants: [
    // A selected day inside a range keeps the solid fill; the band passes
    // under it rather than the disc losing to it.
    {
      selected: true,
      today: true,
      class: { label: "text-primary-foreground" },
    },
  ],
});

interface CalendarContextValue {
  month: Date;
  setMonth: (month: Date) => void;
  locale: DateLocale;
  /** Already resolved — `auto` is settled once, at the root. */
  system: "gregory" | "islamic";
  minDate?: Date;
  maxDate?: Date;
  /** Bounds for the caption's pickers, which are not the selectable bounds. */
  startMonth?: Date;
  endMonth?: Date;
  captionLayout: CalendarCaptionLayout;
}

const CalendarContext = createContext<CalendarContextValue | null>(null);

function useCalendar(component: string): CalendarContextValue {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error(`${component} must be used within a <Calendar>`);
  }
  return context;
}

/**
 * Today, kept current — recomputed on app foreground so a calendar left open
 * overnight doesn't keep showing a stale "today" marker.
 */
function useToday(): Date {
  const [today, setToday] = useState(() => startOfDay(new Date()));

  useEffect(() => {
    const refresh = () => {
      const now = startOfDay(new Date());
      // A new object every resume would invalidate every memo below it for a
      // date that has not changed.
      setToday((current) =>
        current.getTime() === now.getTime() ? current : now,
      );
    };

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => subscription.remove();
  }, []);

  return today;
}

/** Whether a rule, a list or a span rules this day out. */
function isDisabled(
  date: Date,
  disabled: CalendarDisabled | undefined,
  minDate: Date | undefined,
  maxDate: Date | undefined,
): boolean {
  // Bounds compare at local midnight, not the raw instant — otherwise
  // `minDate={new Date()}` would rule out today itself once any of it has elapsed.
  if (minDate && isBefore(date, startOfDay(minDate))) return true;
  if (maxDate && isAfter(date, startOfDay(maxDate))) return true;
  if (!disabled) return false;
  if (typeof disabled === "function") return disabled(date);
  if (Array.isArray(disabled))
    return disabled.some((day) => isSameDay(day, date));
  return isWithin(date, disabled.from, disabled.to);
}

export interface CalendarProps<
  Mode extends CalendarMode = "single",
> extends Omit<ViewProps, "children"> {
  className?: string;
  /** One day, several, or a span with two ends. */
  mode?: Mode;
  /** Controlled selection. Its shape follows `mode`. */
  selected?: CalendarSelection[Mode];
  /** Starting selection when uncontrolled. */
  defaultSelected?: CalendarSelection[Mode];
  onSelect?: (selected: CalendarSelection[Mode]) => void;
  /** Controlled visible month. Any day inside it will do. */
  month?: Date;
  /** Month shown first when uncontrolled. Defaults to the selection, or today. */
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  /** Months side by side. Two is what picking a range across a boundary wants. */
  numberOfMonths?: number;
  /**
   * `dropdown` turns the caption into month and year pickers, which is the
   * difference between choosing a birthday in four taps and in four hundred.
   */
  captionLayout?: CalendarCaptionLayout;
  /** Days that cannot be picked: a list, a span, or a rule. */
  disabled?: CalendarDisabled;
  /** Earliest selectable day. Also stops the caption paging back past it. */
  minDate?: Date;
  /** Latest selectable day. */
  maxDate?: Date;
  /**
   * Earliest month the caption's pickers offer (defaults to `minDate`, or a
   * century back). Separate from `minDate` since it bounds picker range, not
   * which days are selectable — e.g. a birthday picker wants a century of
   * years on offer with no bound on the days inside them.
   */
  startMonth?: Date;
  /** Latest month the caption's pickers offer. Defaults to `maxDate`, else ten years on. */
  endMonth?: Date;
  /**
   * Which day the week's first column is (`0` = Sunday). `auto` asks the
   * locale (most locales start Monday) but isn't the default, since changing
   * an existing calendar's columns shouldn't happen in a version bump.
   * Out-of-range numbers wrap rather than producing a blank column.
   */
  weekStartsOn?: number | "auto";
  /** Draw the neighbouring months' days rather than leaving the cells blank. */
  showOutsideDays?: boolean;
  /**
   * Let a tap on a neighbouring month's day select it. Off by default — those
   * cells exist only to keep the grid six rows tall, and a tap on one is
   * usually a misfire.
   */
  selectOutsideDays?: boolean;
  /**
   * Draw the calendar's own bordered card panel. On by default; turn off when
   * nested inside something that already draws one (e.g. `DatePicker`).
   */
  bordered?: boolean;
  /** BCP 47 tag for the month and weekday names. The device's own by default. */
  locale?: DateLocale;
  /**
   * Which calendar the months/day numbers are counted in. Defaults to
   * `gregory`, not `auto` — a grid whose month boundaries silently shift with
   * device language is a surprise; the caller, not the locale, knows whether
   * the dates being picked are Hijri.
   */
  calendar?: CalendarSystem;
}

function CalendarRoot<Mode extends CalendarMode = "single">({
  className,
  mode = "single" as Mode,
  selected,
  defaultSelected,
  onSelect,
  month: monthProp,
  defaultMonth,
  onMonthChange,
  numberOfMonths = 1,
  captionLayout = "label",
  disabled,
  minDate,
  maxDate,
  startMonth,
  endMonth,
  weekStartsOn: weekStartsOnProp = 0,
  showOutsideDays = true,
  selectOutsideDays = false,
  bordered = true,
  locale,
  calendar = "gregory",
  ...props
}: CalendarProps<Mode>) {
  // Settled once here rather than at each call site, so every part of the
  // grid is certainly reading the same calendar.
  const system = useMemo(
    () => resolveCalendar(calendar, locale),
    [calendar, locale],
  );
  // Settled once too, and normalised: everything below indexes an array of
  // seven with it, where a negative or out-of-range value is a blank column
  // rather than an error anyone would trace back to here.
  const weekStartsOn = useMemo(
    () =>
      weekStartsOnProp === "auto"
        ? localeWeekStart(locale)
        : normalizeWeekStart(weekStartsOnProp),
    [weekStartsOnProp, locale],
  );
  const [internalSelected, setInternalSelected] = useState<
    CalendarSelection[Mode] | undefined
  >(defaultSelected);
  const isControlled = selected !== undefined;
  const value = (
    isControlled ? selected : internalSelected
  ) as CalendarSelection[Mode];

  /**
   * The month to open on: whatever is selected, so a picker reopened on a date
   * chosen last year does not land on today and make it look unselected.
   */
  const initialMonth = useMemo(() => {
    if (defaultMonth) return startOfCalendarMonth(defaultMonth, system, locale);
    const first =
      value instanceof Date
        ? value
        : Array.isArray(value)
          ? value[0]
          : value && typeof value === "object" && "from" in value
            ? (value as DateRange).from
            : undefined;
    return startOfCalendarMonth(first ?? new Date(), system, locale);
    // Only the first render decides this; after that the month is its own state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [internalMonth, setInternalMonth] = useState(initialMonth);
  // Memoised on the *instant*, not the prop — a controlled caller usually
  // passes a fresh `new Date()` each render, which would otherwise invalidate
  // the grid/context memos and rebuild all 42 cells on every unrelated render.
  const controlledMonth = useMemo(
    () =>
      monthProp ? startOfCalendarMonth(monthProp, system, locale) : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monthProp?.getTime(), system, locale],
  );
  const month = controlledMonth ?? internalMonth;

  // How far the calendar may page. `startMonth`/`endMonth` win when given
  // (they're about navigation); `minDate`/`maxDate` stand in otherwise
  // (they're about which days can be picked).
  const monthBounds = useMemo(() => {
    const lower = startMonth ?? minDate;
    const upper = endMonth ?? maxDate;
    return {
      from: lower ? startOfCalendarMonth(lower, system, locale) : undefined,
      to: upper ? startOfCalendarMonth(upper, system, locale) : undefined,
    };
  }, [startMonth, minDate, endMonth, maxDate, system, locale]);

  const setMonth = useCallback(
    (next: Date) => {
      // Clamped here, not just at the arrows — the caption dropdowns and a
      // controlled caller both reach this by other routes.
      const settled = clampDate(
        startOfCalendarMonth(next, system, locale),
        monthBounds.from,
        monthBounds.to,
      );
      if (!monthProp) setInternalMonth(settled);
      onMonthChange?.(settled);
    },
    [monthProp, onMonthChange, system, locale, monthBounds],
  );

  const commit = useCallback(
    (next: CalendarSelection[Mode]) => {
      if (!isControlled) setInternalSelected(next);
      onSelect?.(next);
    },
    [isControlled, onSelect],
  );

  const select = useCallback(
    (date: Date) => {
      const day = startOfDay(date);

      // A tap on a neighbouring month's cell (only reachable with
      // `selectOutsideDays`) commits a date the grid isn't showing — page to
      // it or the selection looks like a miss.
      if (!isSameCalendarMonth(day, month, system, locale)) setMonth(day);

      if (mode === "multiple") {
        const current = (value as Date[] | undefined) ?? [];
        const without = current.filter((picked) => !isSameDay(picked, day));
        const next =
          without.length === current.length ? [...current, day] : without;
        commit(next as CalendarSelection[Mode]);
        return;
      }

      if (mode === "range") {
        const current = value as DateRange | undefined;
        // Three states: no range, half a range, whole range. A tap with a
        // half-open range closes it, unless it lands before the open start —
        // then it becomes the new start.
        if (!current || current.to || isBefore(day, current.from)) {
          commit({ from: day } as CalendarSelection[Mode]);
        } else {
          commit({ from: current.from, to: day } as CalendarSelection[Mode]);
        }
        return;
      }

      // Single. Tapping the selected day again clears it.
      const current = value as Date | undefined;
      commit(
        (isSameDay(current, day) ? undefined : day) as CalendarSelection[Mode],
      );
    },
    [mode, value, commit, month, system, locale, setMonth],
  );

  const context = useMemo(
    () => ({
      month,
      setMonth,
      locale,
      system,
      minDate,
      maxDate,
      startMonth,
      endMonth,
      captionLayout,
    }),
    [
      month,
      setMonth,
      locale,
      system,
      minDate,
      maxDate,
      startMonth,
      endMonth,
      captionLayout,
    ],
  );

  const { root } = calendarVariants({ bordered });
  const months = Math.max(1, numberOfMonths);

  return (
    <CalendarContext.Provider value={context}>
      <View {...props} className={cn(root(), className)}>
        {Array.from({ length: months }, (_unused, offset) => (
          <View key={offset} className="gap-2">
            <CalendarHeader offset={offset} lastOffset={months - 1} />
            <CalendarGrid
              month={addCalendarMonths(month, offset, system, locale)}
              mode={mode}
              value={value}
              onSelect={select}
              disabled={disabled}
              minDate={minDate}
              maxDate={maxDate}
              weekStartsOn={weekStartsOn}
              showOutsideDays={showOutsideDays}
              selectOutsideDays={selectOutsideDays}
              locale={locale}
              system={system}
            />
          </View>
        ))}
      </View>
    </CalendarContext.Provider>
  );
}
CalendarRoot.displayName = "Calendar";

/* -------------------------------------------------------------------------- */
/* Caption                                                                    */
/* -------------------------------------------------------------------------- */

export interface CalendarHeaderProps {
  /** Which month of the run this header sits over. `0` is the first. */
  offset?: number;
  /** The last offset in the run, so the header knows whether it owns the arrow. */
  lastOffset?: number;
}

/**
 * The row over a month: an arrow at each edge, month name centred between.
 * With several months shown, the arrows split across the run (back on the
 * first, forward on the last) instead of duplicating on every header; a month
 * owning neither arrow still lays out a spacer so its name stays centred.
 */
function CalendarHeader({ offset = 0, lastOffset = 0 }: CalendarHeaderProps) {
  const { month, setMonth, locale, system, minDate, maxDate, captionLayout } =
    useCalendar("Calendar.Header");
  const { header, caption } = calendarVariants();
  const shown = addCalendarMonths(month, offset, system, locale);

  const canGoBack =
    !minDate || isBefore(startOfCalendarMonth(minDate, system, locale), month);
  const canGoForward =
    !maxDate || isAfter(startOfCalendarMonth(maxDate, system, locale), shown);

  return (
    <View className={header()}>
      {offset === 0 ? (
        <CalendarNav
          direction="previous"
          disabled={!canGoBack}
          onPress={() => setMonth(addCalendarMonths(month, -1, system, locale))}
        />
      ) : (
        <View className="h-8 w-8" />
      )}

      <View className={caption()}>
        {captionLayout === "dropdown" ? (
          <CalendarDropdowns month={shown} offset={offset} />
        ) : (
          <Text weight="semibold" className="text-base">
            {calendarMonthLabel(shown, system, locale)}
          </Text>
        )}
      </View>

      {offset === lastOffset ? (
        <CalendarNav
          direction="next"
          disabled={!canGoForward}
          onPress={() => setMonth(addCalendarMonths(month, 1, system, locale))}
        />
      ) : (
        <View className="h-8 w-8" />
      )}
    </View>
  );
}

export interface CalendarNavProps {
  direction: "previous" | "next";
  disabled?: boolean;
  onPress?: () => void;
}

/**
 * One paging arrow. Borderless — bordered squares at the ends of a bordered
 * panel would read as boxes, not controls — but keeps a 32px target plus 8px
 * of slop.
 */
function CalendarNav({
  direction,
  disabled = false,
  onPress,
}: CalendarNavProps) {
  const { nav } = calendarVariants();

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        direction === "next" ? "Next month" : "Previous month"
      }
      accessibilityState={{ disabled }}
      className={cn(nav(), disabled ? "opacity-30" : "active:bg-accent")}
    >
      {direction === "next" ? (
        <ChevronRightIcon size={18} />
      ) : (
        <ChevronLeftIcon size={18} />
      )}
    </Pressable>
  );
}

/**
 * Month and year as chips that open a popover panel (not inline) — the
 * caption is a fixed-height row, so an inline list would spill over the grid
 * below. Native pickers are avoided too: stacking one atop a calendar already
 * in a popover is two floating layers, and they can't show a Hijri year.
 */
function CalendarDropdowns({ month, offset }: { month: Date; offset: number }) {
  const { setMonth, locale, system, minDate, maxDate, startMonth, endMonth } =
    useCalendar("Calendar.Caption");

  // Everything here counts in the calendar on screen, not the platform's — a
  // Hijri caption must offer Hijri years/months, not Gregorian ones.
  const months = useMemo(
    () => calendarMonthNames(month, system, locale, "short"),
    [month, system, locale],
  );
  const current = calendarParts(month, system, locale);
  // `startMonth`/`endMonth` bound the lists, falling back to the selectable
  // bounds then to a century back/decade on — separate from `minDate`/`maxDate`
  // since navigation range and selectable days are different questions.
  const first = startMonth ?? minDate;
  const last = endMonth ?? maxDate;
  const firstParts = first ? calendarParts(first, system, locale) : null;
  const lastParts = last ? calendarParts(last, system, locale) : null;
  const bounds = {
    from: firstParts ? firstParts.year : current.year - 150,
    to: lastParts ? lastParts.year : current.year + 10,
  };
  // The month list is bounded too — otherwise a calendar starting March 1925
  // would still offer January/February of that year. Only the outermost
  // bound year loses months; every year between has all twelve.
  const monthOptions = months
    .map((label, index) => ({ label, month: index + 1 }))
    .filter(({ month }) => {
      if (
        firstParts &&
        current.year === firstParts.year &&
        month < firstParts.month
      ) {
        return false;
      }
      if (
        lastParts &&
        current.year === lastParts.year &&
        month > lastParts.month
      ) {
        return false;
      }
      return true;
    });
  // Oldest first — the list opens scrolled to the current year (not always at
  // the top), so it no longer needs a newest-first hack to surface likely years.
  const years = Array.from(
    { length: Math.max(1, bounds.to - bounds.from + 1) },
    (_unused, index) => bounds.from + index,
  );

  /*
   * Navigated by months rather than by building a date, because there is no
   * `new Date(hijriYear, hijriMonth)`. A Hijri year is always twelve months,
   * so a year jump is twelve of them.
   */
  const choose = (months_: number) => {
    setMonth(addCalendarMonths(month, months_ - offset, system, locale));
  };

  return (
    <>
      <CaptionDropdown
        label={months[current.month - 1] ?? String(current.month)}
        accessibilityLabel="Month"
        options={monthOptions.map((option) => option.label)}
        active={monthOptions.findIndex(
          (option) => option.month === current.month,
        )}
        width={MONTH_LIST_WIDTH}
        onSelect={(index) =>
          choose((monthOptions[index]?.month ?? current.month) - current.month)
        }
      />
      <CaptionDropdown
        label={String(current.year)}
        accessibilityLabel="Year"
        options={years.map(String)}
        active={years.indexOf(current.year)}
        width={YEAR_LIST_WIDTH}
        onSelect={(index) => choose((years[index]! - current.year) * 12)}
      />
    </>
  );
}

/** Panel widths. A month name needs the room; a four-digit year does not. */
const MONTH_LIST_WIDTH = 176;
const YEAR_LIST_WIDTH = 132;

/**
 * Height of one option row (and max list height). A constant, not a
 * measurement, since it must be known before layout to open the list already
 * scrolled to the right spot.
 */
const OPTION_HEIGHT = 40;
const LIST_MAX_HEIGHT = OPTION_HEIGHT * 6.5;

/**
 * One chip and the list of options it opens. A column list, not a grid of
 * chips — a century of years as a grid is an unscannable wall of numbers with
 * no natural order to scroll to.
 */
function CaptionDropdown({
  label,
  accessibilityLabel,
  options,
  active,
  width,
  onSelect,
}: {
  label: string;
  accessibilityLabel: string;
  options: string[];
  /** Index of the option currently in the caption, or -1 for none. */
  active: number;
  width: number;
  onSelect: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<ScrollView>(null);
  /*
   * The check is given a colour rather than left to its own fallback, which is
   * white — right inside a filled control, invisible on this panel.
   */
  const rawTick = useCSSVariable("--color-foreground");
  const tick = typeof rawTick === "string" ? rawTick : undefined;

  // Opens centred on the active option (not pinned to an edge) so neighbouring
  // years are visible too, instead of scrolled to the top of a long list.
  const scrollToActive = useCallback(() => {
    if (active < 0) return;
    const centred =
      active * OPTION_HEIGHT - LIST_MAX_HEIGHT / 2 + OPTION_HEIGHT / 2;
    list.current?.scrollTo({ y: Math.max(0, centred), animated: false });
  }, [active]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Popover.Trigger>
        <CaptionChip
          label={label}
          expanded={open}
          accessibilityLabel={accessibilityLabel}
        />
      </Popover.Trigger>
      <Popover.Content align="center" width={width} className="p-1.5">
        <ScrollView
          ref={list}
          bounces={false}
          showsVerticalScrollIndicator={false}
          style={{ maxHeight: LIST_MAX_HEIGHT }}
          // Fires once the rows exist, which is the first moment there is
          // anything to scroll. Doing it on mount would scroll an empty list.
          onContentSizeChange={scrollToActive}
        >
          {options.map((option, index) => {
            const selected = index === active;
            return (
              <Pressable
                key={option}
                onPress={() => {
                  onSelect(index);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={{ height: OPTION_HEIGHT }}
                className={cn(
                  "flex-row items-center justify-between gap-2 rounded-xl px-3",
                  selected ? "bg-accent" : "active:bg-accent",
                )}
              >
                <Text size="sm" weight={selected ? "semibold" : "normal"}>
                  {option}
                </Text>
                {selected ? <CheckIcon size={16} color={tick} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </Popover.Content>
    </Popover>
  );
}

function CaptionChip({
  label,
  expanded,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  expanded: boolean;
  accessibilityLabel: string;
  /** Supplied by `Popover.Trigger`, which clones this to open the panel. */
  onPress?: (...args: unknown[]) => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded }}
      className="flex-row items-center gap-1 rounded-lg px-2 py-1.5 active:bg-accent"
    >
      <Text weight="semibold">{label}</Text>
      {/*
        The chevron says the chip opens something. Without it a bold word in the
        middle of a header is indistinguishable from the plain caption layout,
        and nobody thinks to press it.
      */}
      <ChevronDownIcon size={14} />
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Grid                                                                       */
/* -------------------------------------------------------------------------- */

interface GridProps {
  month: Date;
  mode: CalendarMode;
  value: unknown;
  onSelect: (date: Date) => void;
  disabled?: CalendarDisabled;
  minDate?: Date;
  maxDate?: Date;
  weekStartsOn: number;
  showOutsideDays: boolean;
  selectOutsideDays?: boolean;
  locale: DateLocale;
  system: "gregory" | "islamic";
}

function CalendarGrid({
  month,
  mode,
  value,
  onSelect,
  disabled,
  minDate,
  maxDate,
  weekStartsOn,
  showOutsideDays,
  selectOutsideDays = false,
  locale,
  system,
}: GridProps) {
  // Six rows of consecutive days anchored on this calendar's month start —
  // weekday order is shared between calendars; only month boundaries and day
  // numbers differ.
  const weeks = useMemo(
    () => monthGrid(month, weekStartsOn, system, locale),
    [month, weekStartsOn, system, locale],
  );
  const headings = useMemo(
    () => weekdayNames(locale, weekStartsOn),
    [locale, weekStartsOn],
  );
  const today = useToday();

  const range = mode === "range" ? (value as DateRange | undefined) : undefined;
  const multiple =
    mode === "multiple" ? ((value as Date[] | undefined) ?? []) : [];
  const single = mode === "single" ? (value as Date | undefined) : undefined;

  return (
    // React Native has no `grid` role, so the month announces itself as a list
    // of days and each day carries its own full date as its label.
    <View accessibilityRole="list" className="gap-1">
      <View className="flex-row">
        {headings.map((heading) => (
          <Text key={heading} size="xs" muted className="flex-1 text-center">
            {heading}
          </Text>
        ))}
      </View>

      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} className="flex-row">
          {week.map((date, dayIndex) => {
            const outside = !isSameCalendarMonth(date, month, system, locale);
            if (outside && !showOutsideDays) {
              // A spacer, not nothing: the row has to stay seven wide or the
              // columns stop lining up with their headings.
              return <View key={dayIndex} className="h-10 flex-1" />;
            }

            const isStart = mode === "range" && isSameDay(date, range?.from);
            const isEnd = mode === "range" && isSameDay(date, range?.to);

            const selected =
              mode === "range"
                ? isStart || isEnd
                : mode === "multiple"
                  ? multiple.some((picked) => isSameDay(picked, date))
                  : isSameDay(date, single);

            // Inclusive of both ends — an end must carry its half of the band,
            // or there's a gap between the disc and the rest of the range.
            const inRange = !!range?.to && isWithin(date, range.from, range.to);

            // Whether the band continues past this cell's edge — it stops at a
            // range end or a row edge (so a weekend-spanning range closes
            // Saturday, reopens Sunday).
            const openStart = inRange && !isStart && dayIndex > 0;
            const openEnd = inRange && !isEnd && dayIndex < 6;

            // A neighbouring month's day is drawn, not offered. Reaching into
            // July from June is what the arrows are for.
            const ruledOut =
              isDisabled(date, disabled, minDate, maxDate) ||
              (outside && !selectOutsideDays);

            return (
              <CalendarDay
                key={dayIndex}
                date={date}
                outside={outside}
                selected={selected}
                inRange={inRange}
                rangeStart={isStart}
                rangeEnd={isEnd}
                today={isSameDay(date, today)}
                disabled={ruledOut}
                openStart={openStart}
                openEnd={openEnd}
                locale={locale}
                system={system}
                onPress={() => onSelect(date)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

interface DayProps {
  date: Date;
  outside: boolean;
  selected: boolean;
  /** Anywhere inside the range, ends included. */
  inRange: boolean;
  rangeStart?: boolean;
  rangeEnd?: boolean;
  today: boolean;
  disabled: boolean;
  /** The band carries on past this cell's leading edge. */
  openStart: boolean;
  /** The band carries on past this cell's trailing edge. */
  openEnd: boolean;
  locale: DateLocale;
  system: "gregory" | "islamic";
  onPress: () => void;
}

function CalendarDay({
  date,
  outside,
  selected,
  inRange,
  rangeStart = false,
  rangeEnd = false,
  today,
  disabled,
  openStart,
  openEnd,
  locale,
  system,
  onPress,
}: DayProps) {
  const styles = dayVariants({
    selected,
    today: today && !selected,
    outside,
    disabled,
    fadedBand: disabled && inRange,
  });

  // An end of the range fills half its cell from the centre outward (so the
  // band emerges from behind the centred disc, not beside it); other days in
  // range fill the whole cell. A single-day range gets both halves, i.e. no band.
  const bandStyle = inRange
    ? {
        left: rangeStart ? ("50%" as const) : 0,
        right: rangeEnd ? ("50%" as const) : 0,
        borderTopLeftRadius: openStart ? 0 : DAY_RADIUS,
        borderBottomLeftRadius: openStart ? 0 : DAY_RADIUS,
        borderTopRightRadius: openEnd ? 0 : DAY_RADIUS,
        borderBottomRightRadius: openEnd ? 0 : DAY_RADIUS,
      }
    : null;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={calendarLongDate(date, system, locale)}
      accessibilityState={{ selected, disabled }}
      className={styles.cell()}
    >
      {bandStyle ? <View className={styles.band()} style={bandStyle} /> : null}
      <View className={styles.disc()}>
        <Text className={styles.label()}>
          {calendarDayNumber(date, system, locale)}
        </Text>
      </View>
    </Pressable>
  );
}

export const Calendar = Object.assign(CalendarRoot, {
  Header: CalendarHeader,
  Nav: CalendarNav,
  Grid: CalendarGrid,
  Day: CalendarDay,
});
