/**
 * Select — a picker with one trigger and three ways of showing its options,
 * chosen by the `presentation` prop since which is right depends on what
 * surrounds the trigger, not on the options themselves:
 *
 * - `sheet` (default): bottom of the screen. Best for long lists / small screens.
 * - `inline`: expands in normal layout flow, pushing content below it down.
 * - `overlay`: floats above the page via portal, anchored to the trigger.
 *
 * ```tsx
 * <Select value={region} onValueChange={setRegion} presentation="overlay">
 *   <Select.Item value="us" label="United States" />
 * </Select>
 * ```
 *
 * `searchable` adds a filter above the list matching on option labels — it
 * narrows what's *shown*, the declared options stay the source of truth.
 * `Select.Group` divides a long list under a heading; grouping is purely
 * presentational (the value is still a flat string) and the filter reaches
 * through groups, dropping any it empties out.
 */
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { tv } from "tailwind-variants";
import { useCSSVariable } from "uniwind";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "@/components/ui/icons";
import { NativeHost, getNativeUI } from "@/lib/native";
import { Portal } from "@/components/ui/portal";
import { Glass } from "@/components/ui/glass";
import { Text, textChildren } from "@/components/ui/text";
import { useBackHandler } from "@/hooks/use-back-handler";
import { cn } from "@/lib/cn";
import { TrueSheet } from "@lodev09/react-native-true-sheet";
import { useSheetBackground } from "@/components/ui/bottom-sheet/use-sheet-background";
import { InsideBottomSheetProvider } from "@/components/ui/bottom-sheet/bottom-sheet-context";
import { InputGroup } from "@/components/ui/input-group";
import { SearchField } from "@/components/ui/search-field";
import { nativeSelectSupportsOptions } from "./native-select-contract";
import { HapticPressable } from "../haptic-pressable";

/** The floating/inline options list's own corner radius — `rounded-xl`. */
const LIST_RADIUS = 12;

const selectVariants = tv({
  slots: {
    // `rounded-lg`, the same radius Button and Input use — a select sitting in
    // a form beside either of them should read as the same family of control.
    trigger:
      "w-full flex-row items-center justify-between gap-3 rounded-lg bg-popover px-4 py-3.5",
    triggerLabel: "flex-1 text-base font-medium text-foreground min-h-6",
    placeholder: "flex-1 text-base text-muted-foreground min-h-6",
    // Only the padding — the surface itself is `Glass` now (see the
    // `inline`/`overlay` branches below), not a class here.
    list: "p-2",
    // The block of options inside a sheet. The sheet is the surface there, so
    // this is what `listClassName` has to reach instead of `list`.
    options: "gap-1 pb-2",
    search: "pb-2",
    empty: "px-3 py-6 text-center text-sm text-muted-foreground",
    item: "flex-row items-center gap-2 rounded-lg px-3 py-3",
    itemLabel: "flex-1 text-base font-medium text-foreground",
    itemIndicator: "h-5 w-5 items-center justify-center",
    group: "gap-1",
    groupLabel: "px-3 pb-1 pt-2",
  },
  variants: {
    selected: {
      true: { item: "bg-accent" },
    },
    disabled: {
      true: { trigger: "opacity-[0.64]" },
    },
    itemDisabled: {
      true: { item: "opacity-[0.64]" },
    },
    presentation: {
      sheet: {},
      inline: { list: "mt-2" },
      overlay: {},
    },
  },
  defaultVariants: {
    presentation: "sheet",
  },
});

export type SelectPresentation = "sheet" | "inline" | "overlay";

interface SelectContextValue {
  value: string | undefined;
  onSelect: (value: string) => void;
  query: string;
  setQuery: (query: string) => void;
}

const SelectContext = createContext<SelectContextValue | null>(null);

/**
 * The filter field's text, from inside an open Select. For a caller
 * rendering its own (e.g. virtualized) rows instead of declaring
 * `Select.Item`s directly — this is how it gets the query to filter its own
 * data with; `setQuery` lets it clear/seed the field too.
 *
 * ```tsx
 * const { query } = useSelectSearch();
 * const rows = useMemo(() => filter(timezones, query), [query]);
 * ```
 */
export function useSelectSearch(): {
  query: string;
  setQuery: (query: string) => void;
} {
  const context = useContext(SelectContext);
  if (!context) {
    throw new Error("useSelectSearch must be used within a <Select>");
  }
  return { query: context.query, setQuery: context.setQuery };
}

export interface SelectItemProps {
  value: string;
  label: string;
  /** Extra classes for the option row. */
  className?: string;
  /** Extra classes for the option's label. */
  labelClassName?: string;
  /**
   * Shows the option but refuses it — a plan above the current tier, a region
   * with nothing in stock. Kept in the list rather than dropped from it, because
   * an option that vanishes reads as one that never existed.
   */
  disabled?: boolean;
}

/** Declarative option. Rendered inside whichever surface is presenting. */
function SelectItem({
  value,
  label,
  disabled,
  className,
  labelClassName,
}: SelectItemProps) {
  const context = useContext(SelectContext);
  if (!context) {
    throw new Error("Select.Item must be used within a <Select>");
  }

  const selected = context.value === value;
  const { item, itemLabel, itemIndicator } = selectVariants({
    selected,
    itemDisabled: !!disabled,
  });
  const checkColor = useCSSVariable("--color-muted-foreground");

  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => context.onSelect(value)}
      className={item({ className })}
    >
      <Text className={itemLabel({ className: labelClassName })}>{label}</Text>
      <View className={itemIndicator()}>
        {selected ? (
          <CheckIcon
            size={16}
            color={typeof checkColor === "string" ? checkColor : "#737373"}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

export interface SelectGroupProps {
  /**
   * Heading over the run of options. Announced as a header, so a screen reader
   * reaching the group is told what it is before walking into it.
   */
  label?: string;
  /** Extra classes for the group wrapper. */
  className?: string;
  /** Extra classes for the heading. */
  labelClassName?: string;
  children: ReactNode;
}

/**
 * A titled run of options.
 *
 * Purely a way of arranging the list: a grouped Select still reports one flat
 * string, and `Select.Item` needs to know nothing about being inside one.
 */
function SelectGroup({
  label,
  className,
  labelClassName,
  children,
}: SelectGroupProps) {
  const { group, groupLabel } = selectVariants();

  return (
    <View className={cn(group(), className)}>
      {label ? (
        <View
          accessibilityRole="header"
          className={cn(groupLabel(), labelClassName)}
        >
          <Text
            size="xs"
            weight="medium"
            muted
            className="uppercase tracking-wide"
          >
            {label}
          </Text>
        </View>
      ) : null}
      {textChildren(children)}
    </View>
  );
}

/**
 * Walk the declared children, visiting every `Select.Item` (including ones
 * nested inside a `Select.Group`) — flattened once here since both the
 * selected label and the native picker's option list need the flat set.
 */
function eachOption(
  children: ReactNode,
  visit: (option: SelectItemProps) => void,
) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === SelectGroup) {
      eachOption((child.props as SelectGroupProps).children, visit);
      return;
    }
    if (child.type !== SelectItem) return;
    const { value, label, disabled } = child.props as SelectItemProps;
    visit({ value, label, disabled });
  });
}

/** What a pass of the filter left, and how much there was to filter. */
interface FilterResult {
  /** The children to render. */
  kept: ReactNode[];
  /** How many `Select.Item`s the pass saw, at any depth it can reach. */
  seen: number;
}

/**
 * The children a query leaves standing. A group is dropped when nothing
 * inside it survives (an empty heading reads as broken, not filtered).
 * Anything that's neither an item nor a group (captions, a caller's own
 * virtualized list) is left alone untouched — dropping those used to make a
 * `Select.Item` inside a virtualized list vanish the moment anyone typed.
 * `seen === 0` means the caller is filtering its own rows via
 * `useSelectSearch`, so there is nothing here to call "empty".
 */
function filterOptions(children: ReactNode, needle: string): FilterResult {
  const kept: ReactNode[] = [];
  let seen = 0;

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) {
      if (child !== null && child !== undefined && child !== false)
        kept.push(child);
      return;
    }

    if (child.type === SelectGroup) {
      const props = child.props as SelectGroupProps;
      const inner = filterOptions(props.children, needle);
      seen += inner.seen;
      if (inner.kept.length) {
        kept.push(
          cloneElement(child as ReactElement<SelectGroupProps>, {}, inner.kept),
        );
      }
      return;
    }

    if (child.type === SelectItem) {
      seen += 1;
      const { label } = child.props as SelectItemProps;
      if (label.toLowerCase().includes(needle)) kept.push(child);
      return;
    }

    kept.push(child);
  });

  return { kept, seen };
}

/** Trigger frame in window coordinates, measured when the list opens. */
interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SelectProps {
  /** Extra classes for the wrapper around the trigger (margins, width). Use
   * `triggerClassName` to restyle the field itself. */
  className?: string;
  /** The selected option's `value`. Leave unset for the placeholder. */
  value?: string;
  /**
   * What the trigger shows for the current `value`. Select normally reads
   * this off its `Select.Item` children, but can't when a list component
   * renders those rows itself — pass it explicitly in that case.
   */
  valueLabel?: string;
  /** Called with the `value` of the option that was picked. */
  onValueChange: (value: string) => void;
  /** Shown on the trigger while nothing is selected. */
  placeholder?: string;
  /** Refuses the trigger and dims it. The options cannot be opened. */
  disabled?: boolean;
  /** Extra classes for the trigger — the field you press to open the list. */
  triggerClassName?: string;
  /** Extra classes for the selected option's text on the trigger. */
  valueClassName?: string;
  /** Extra classes for the placeholder text on the trigger. */
  placeholderClassName?: string;
  /**
   * Extra classes for the surface the options sit on. In `sheet` the sheet is
   * that surface, so this reaches the block of options inside it instead.
   */
  listClassName?: string;
  /** Extra classes for the row the filter field sits in. `searchable` only. */
  searchClassName?: string;
  /** Extra classes for the filter field itself. `searchable` only. */
  searchInputClassName?: string;
  /**
   * Extra classes for the box drawn around the filter field — its fill, border
   * and radius. `searchable` only.
   */
  searchContainerClassName?: string;
  /** Extra classes for the message shown when the filter matches nothing. */
  emptyClassName?: string;
  /**
   * Where the options appear. `sheet` takes the bottom of the screen, `inline`
   * expands the list in layout flow, `overlay` floats it above the page
   * anchored to the trigger.
   */
  presentation?: SelectPresentation;
  /** Sheet title shown above the options. `sheet` presentation only. */
  title?: string;
  /**
   * Width of the floating list. `trigger` matches the trigger, `content` sizes
   * to the longest option, or pass a pixel value. `overlay` only.
   */
  contentWidth?: "trigger" | "content" | number;
  /** Gap between the trigger and the floating list. `overlay` only. */
  offset?: number;
  /** Called when the options open or close. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Put a filter above the options, matching case-insensitively on any part of
   * a label. Not auto-focused on open — that would throw the keyboard over
   * the list you're trying to look at.
   */
  searchable?: boolean;
  /** Placeholder for the filter field. `searchable` only. */
  searchPlaceholder?: string;
  /** Shown in place of the list when the filter matches nothing. */
  emptyMessage?: string;
  /**
   * Render the platform's own picker instead of the trigger-and-list pair.
   * Requires the optional `@expo/ui` package (no-op without it). The
   * platform draws it, so `className`/`title`/`presentation` are ignored —
   * `Select.Item` children still declare the options.
   */
  native?: boolean;
  glass?: boolean;
  interactive?: boolean;
  radius?: number;
  /**
   * Native picker style. `menu` is a compact button opening a dropdown;
   * `wheel` is an always-visible rotor (iOS; falls back to `menu` elsewhere).
   */
  nativeAppearance?: "menu" | "wheel";
  children: ReactNode;
}

/**
 * Bridges `presentation="sheet"`'s own open/close onto TrueSheet's
 * ref-imperative present()/dismiss() — TrueSheet has no controlled-boolean
 * form of its own. `children` already brings its own scrolling list
 * (the `max-h-96` ScrollView above), so this doesn't wrap it in a second one
 * — just tells TrueSheet a scrollable descendant exists.
 *
 * Not mounted until the field is opened for the first time (`mounted`),
 * rather than always-mounted-but-dismissed. A form with several `sheet`
 * selects otherwise puts one real `TrueSheetViewController` per field into
 * TrueSheet's own native registry (allocated and registered at mount —
 * `TrueSheetView.mm`'s `initWithFrame`/`didMoveToWindow` — well before
 * `.present()` is ever called), still unpresented but sitting alongside the
 * parent sheet for as long as the field exists. That's the one concrete,
 * reproducible difference between a form-in-a-sheet (many such fields) and
 * a bare `<Select>` (none) — matching exactly which sheets lose their
 * Liquid Glass background and iOS 26 floating chrome. Once opened, the
 * sheet stays mounted (`present()`/`dismiss()` toggle it after that) rather
 * than unmounting again, so a reopen is instant.
 *
 * `presentedRef` additionally guards `.dismiss()` from ever firing before
 * `.present()` has actually run.
 *
 * `anchor="right"` + `maxContentWidth` match BottomSheet's own side-sheet
 * treatment on wide layouts (components/ui/bottom-sheet/bottom-sheet.tsx) —
 * stacked on top of a parent sheet that's itself docked to the right, a
 * plain full-width sheet reads as an unrelated overlay rather than a nested
 * panel of the same one.
 */
function SelectSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const sheetRef = useRef<TrueSheet>(null);
  const { onDetentChange: handleDetentChange, ...background } =
    useSheetBackground();
  const presentedRef = useRef(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    if (open) {
      sheetRef.current?.present();
      presentedRef.current = true;
    } else if (presentedRef.current) {
      sheetRef.current?.dismiss();
    }
  }, [mounted, open]);

  if (!mounted) return null;

  return (
    <TrueSheet
      ref={sheetRef}
      anchor="right"
      maxContentWidth={400}
      scrollable
      detached
      {...background}
      onDidDismiss={onClose}
      onDetentChange={handleDetentChange}
    >
      <InsideBottomSheetProvider value={true}>
        <View className="p-4">{children}</View>
      </InsideBottomSheetProvider>
    </TrueSheet>
  );
}

function SelectRoot({
  className,
  value,
  valueLabel,
  onValueChange,
  placeholder = "Select an option",
  glass,
  interactive,
  radius,
  disabled,
  triggerClassName,
  valueClassName,
  placeholderClassName,
  listClassName,
  searchClassName,
  searchInputClassName,
  searchContainerClassName,
  emptyClassName,
  presentation = "sheet",
  title,
  contentWidth = "trigger",
  offset = 8,
  onOpenChange,
  searchable = false,
  searchPlaceholder = "Search",
  emptyMessage = "No matches",
  native,
  nativeAppearance = "menu",
  children,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [listHeight, setListHeight] = useState(0);
  const triggerRef = useRef<View>(null);
  const chevron = useSharedValue(0);
  const { height: screenHeight } = useWindowDimensions();

  const options = useMemo(() => {
    const collected: SelectItemProps[] = [];
    eachOption(children, (option) => collected.push(option));
    return collected;
  }, [children]);

  // @expo/ui's Picker has only a control-wide `enabled` flag, no per-item
  // disabled — falls back to the styled Select when any item needs it.
  const nativeUI =
    native && nativeSelectSupportsOptions(options) ? getNativeUI() : null;

  const selectedLabel = useMemo(
    () => valueLabel ?? options.find((option) => option.value === value)?.label,
    [options, value, valueLabel],
  );

  // `null` when nothing is being filtered (the common case) means "render
  // the children as given" — an unsearched Select does no per-option work.
  const filtered = useMemo(() => {
    const needle = searchable ? query.trim().toLowerCase() : "";
    if (!needle) return null;

    return filterOptions(children, needle);
  }, [children, query, searchable]);

  // A caller rendering its own rows filters them itself, so `seen` is zero —
  // Select shouldn't claim "no matches" over an answer it was never shown.
  const noMatches =
    filtered !== null && filtered.seen > 0 && filtered.kept.length === 0;

  const close = useCallback(() => {
    chevron.value = withTiming(0, { duration: 160 });
    setOpen(false);
    onOpenChange?.(false);
    // A filter left behind would be waiting the next time the list opens, with
    // most of the options missing and no obvious reason why.
    setQuery("");
  }, [chevron, onOpenChange]);

  // An open overlay list catches the Android back button, closing itself
  // instead of popping the screen behind it. The `sheet` presentation gets the
  // same behaviour from its BottomSheet; the native picker owns its own back.
  useBackHandler(open && presentation === "overlay" && !nativeUI, close);

  const toggle = useCallback(() => {
    if (open) {
      close();
      return;
    }

    const show = () => {
      chevron.value = withTiming(1, { duration: 160 });
      setOpen(true);
      onOpenChange?.(true);
    };

    if (presentation !== "overlay") {
      show();
      return;
    }

    // The floating list is positioned in window coordinates, so it has to know
    // where the trigger actually landed — not where layout said it would.
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
      show();
    });
  }, [chevron, close, onOpenChange, open, presentation]);

  const context = useMemo<SelectContextValue>(
    () => ({
      value,
      onSelect: (next) => {
        onValueChange(next);
        close();
      },
      query,
      setQuery,
    }),
    [value, onValueChange, close, query],
  );

  const slots = selectVariants({ disabled: !!disabled, presentation });
  const chevronColor = useCSSVariable("--color-muted-foreground");

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevron.value * 180}deg` }],
  }));

  if (nativeUI) {
    const { Host, Picker } = nativeUI;
    // The native picker has no empty state, so an unset value shows the first
    // selectable option rather than the placeholder.
    const firstEnabled = options.find((option) => !option.disabled);
    return (
      // A picker fills the width of the row it sits in and reports its own
      // height — a menu is a compact button, a wheel a full rotor, and the
      // platform is the only thing that knows which by how much.
      <NativeHost
        host={Host}
        matchContents={{ vertical: true }}
        ignoreSafeArea="keyboard"
      >
        <Picker
          selectedValue={value ?? firstEnabled?.value ?? ""}
          onValueChange={(next: string) => onValueChange(next)}
          appearance={nativeAppearance}
          enabled={!disabled}
        >
          {options.map((option) => (
            <Picker.Item
              key={option.value}
              label={option.label}
              value={option.value}
            />
          ))}
        </Picker>
      </NativeHost>
    );
  }

  const chevronNode = (
    <Animated.View style={chevronStyle}>
      <ChevronDownIcon
        color={typeof chevronColor === "string" ? chevronColor : "#737373"}
      />
    </Animated.View>
  );

  const trigger = (
    <HapticPressable
      ref={triggerRef}
      glass={glass}
      interactive={interactive}
      radius={radius}
      accessibilityRole="combobox"
      accessibilityState={{ disabled: !!disabled, expanded: open }}
      disabled={disabled}
      onPress={toggle}
      className={slots.trigger({ className: triggerClassName })}
      fallbackClassName="border border-border bg-card"
    >
      {selectedLabel ? (
        <Text className={slots.triggerLabel({ className: valueClassName })}>
          {selectedLabel}
        </Text>
      ) : (
        <Text
          className={slots.placeholder({ className: placeholderClassName })}
        >
          {placeholder}
        </Text>
      )}
      {chevronNode}
    </HapticPressable>
  );

  // Built once here, not per presentation — the three surfaces only differ in
  // where they place the field (above the scroller), not what it is.
  const search = searchable ? (
    <View className={slots.search({ className: searchClassName })}>
      <InputGroup>
        <InputGroup.Prefix isDecorative>
          <SearchIcon
            size={18}
            color={typeof chevronColor === "string" ? chevronColor : "#737373"}
          />
        </InputGroup.Prefix>
        <InputGroup.Input
          variant="filled"
          size="sm"
          className={searchInputClassName}
          containerClassName={searchContainerClassName}
          value={query}
          onChangeText={setQuery}
          placeholder={searchPlaceholder}
          accessibilityLabel={searchPlaceholder}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </InputGroup>
    </View>
  ) : null;

  const optionList = noMatches ? (
    <Text className={slots.empty({ className: emptyClassName })}>
      {emptyMessage}
    </Text>
  ) : filtered === null ? (
    textChildren(children)
  ) : (
    filtered.kept
  );

  if (presentation === "sheet") {
    return (
      <SelectContext.Provider value={context}>
        <View className={className}>{trigger}</View>
        {/* The sheet only ever reports a close — it is opened from the
            trigger — and close() has the chevron to put back. */}
        <SelectSheet open={open} onClose={close}>
          {/* Re-provide the select context — the sheet portals its children
              out of this subtree, so Select.Item would otherwise lose it. */}
          <SelectContext.Provider value={context}>
            {title ? (
              <Text size="lg" weight="semibold" className="mb-2 px-3">
                {title}
              </Text>
            ) : null}
            {searchable ? (
              <View className="pb-3">
                <SearchField
                  value={query}
                  onChangeText={setQuery}
                  onClose={close}
                  placeholder={searchPlaceholder}
                />
              </View>
            ) : null}
            <ScrollView
              bounces={false}
              className="max-h-96"
              // The filter is a text field above a scroller: dismissing the
              // keyboard on a drag is what lets you look at what you filtered
              // to without first tapping somewhere neutral.
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
            >
              <View className={slots.options({ className: listClassName })}>
                {optionList}
              </View>
            </ScrollView>
          </SelectContext.Provider>
        </SelectSheet>
      </SelectContext.Provider>
    );
  }

  if (presentation === "inline") {
    return (
      <SelectContext.Provider value={context}>
        <View className={className}>
          {trigger}
          {open ? (
            <Animated.View
              entering={FadeIn.duration(140)}
              exiting={FadeOut.duration(120)}
            >
              <Glass
                interactive
                radius={LIST_RADIUS}
                fallbackClassName="border border-border bg-popover shadow-sm"
                className={slots.list({ className: listClassName })}
              >
                {search}
                {optionList}
              </Glass>
            </Animated.View>
          ) : null}
        </View>
      </SelectContext.Provider>
    );
  }

  // Flip above the trigger when the list would run off the bottom. listHeight
  // is 0 on the first frame, so the list opens downwards and corrects itself
  // once measured — which is invisible inside the 140ms fade.
  const spaceBelow = anchor
    ? screenHeight - (anchor.y + anchor.height) - offset
    : 0;
  const flip = !!anchor && listHeight > 0 && listHeight > spaceBelow;

  const overlayPosition = anchor
    ? {
        position: "absolute" as const,
        left: anchor.x,
        ...(flip
          ? { bottom: screenHeight - anchor.y + offset }
          : { top: anchor.y + anchor.height + offset }),
        ...(contentWidth === "trigger"
          ? { minWidth: anchor.width }
          : typeof contentWidth === "number"
            ? { width: contentWidth }
            : { minWidth: anchor.width }),
        // Never collapse to nothing in a cramped viewport — the list scrolls.
        maxHeight: Math.max((flip ? anchor.y : spaceBelow) - offset, 160),
      }
    : null;

  const onListLayout = (event: LayoutChangeEvent) => {
    setListHeight(event.nativeEvent.layout.height);
  };

  return (
    <SelectContext.Provider value={context}>
      <View className={className}>{trigger}</View>

      {open && overlayPosition ? (
        <Portal>
          {/* Full-screen catcher dismissing on outside press. Hidden from
              assistive tech — an unlabelled full-screen "button" would sit
              ahead of the options in swipe order; the back gesture/modal flag
              handles dismissal there instead. */}
          <Pressable
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            onPress={close}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          />
          <SelectContext.Provider value={context}>
            <Animated.View
              entering={FadeIn.duration(140)}
              exiting={FadeOut.duration(120)}
              onLayout={onListLayout}
              style={overlayPosition}
            >
              <Glass
                interactive
                radius={LIST_RADIUS}
                fallbackClassName="border border-border bg-popover shadow-lg"
                className={slots.list({ className: listClassName })}
                // A modal layer, like the sheet presentation — without this a
                // screen reader could walk out of the list into the covered
                // page behind it. The sheet gets this from BottomSheet.
                accessibilityViewIsModal
              >
                {search}
                <ScrollView
                  bounces={false}
                  showsVerticalScrollIndicator={false}
                  keyboardDismissMode="on-drag"
                  keyboardShouldPersistTaps="handled"
                >
                  {optionList}
                </ScrollView>
              </Glass>
            </Animated.View>
          </SelectContext.Provider>
        </Portal>
      ) : null}
    </SelectContext.Provider>
  );
}

SelectItem.displayName = "Select.Item";
SelectGroup.displayName = "Select.Group";

export const Select = Object.assign(SelectRoot, {
  Item: SelectItem,
  Group: SelectGroup,
});
