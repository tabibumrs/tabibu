/**
 * Date helpers for the calendar. No date library — a full timezone database
 * is a poor trade for rendering seven columns.
 *
 * Rules that are easy to violate accidentally:
 * - Compare days via `startOfDay` (time-of-day breaks equality).
 * - Add months with `setMonth`, step days with `setDate` — never
 *   milliseconds (DST shifts an hour, enough to land on the wrong side of
 *   midnight).
 * - Normalize to the 1st before adding months — `setMonth` on the 31st can
 *   overflow into the month after next (Jan 31 + 1 month = Mar 3rd).
 * - Read dates via `Intl.formatToParts`, never by parsing formatted text —
 *   only the numbers are ours; order/separators belong to the locale.
 */

/** Names of the weekdays and months, in the caller's locale. */
export type DateLocale = string | undefined;

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function isSameDay(a: Date | null | undefined, b: Date | null | undefined): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * Day 0 of the *next* month, which the platform resolves to the last day of
 * this one — so a leap February needs no special case.
 */
export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

export function addMonths(date: Date, months: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), 1);
  copy.setMonth(copy.getMonth() + months);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function isBefore(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() < startOfDay(b).getTime();
}

export function isAfter(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() > startOfDay(b).getTime();
}

/** Inclusive at both ends, which is what a selected range means to a reader. */
export function isWithin(date: Date, from: Date, to: Date): boolean {
  const time = startOfDay(date).getTime();
  const start = startOfDay(from).getTime();
  const end = startOfDay(to).getTime();
  return time >= Math.min(start, end) && time <= Math.max(start, end);
}

/**
 * `date` pulled inside `min`..`max`, at day resolution. Returns the bound at
 * its own start of day, so a `maxDate` carrying a time (e.g. 17:30) doesn't
 * compare as *after* the last selectable day.
 */
export function clampDate(date: Date, min?: Date, max?: Date): Date {
  if (min && isBefore(date, min)) return startOfDay(min);
  if (max && isAfter(date, max)) return startOfDay(max);
  return date;
}

/**
 * A first-day-of-week index made safe. Callers use it as `(day +
 * weekStartsOn) % 7`, where an out-of-range or negative value yields an
 * `undefined` weekday name — both directions wrap here.
 */
export function normalizeWeekStart(weekStartsOn: number): number {
  if (!Number.isFinite(weekStartsOn)) return 0;
  return ((Math.trunc(weekStartsOn) % 7) + 7) % 7;
}

/**
 * The day the week starts on for this locale, as `Date.getDay()` counts it
 * (0 = Sunday). Falls back to Sunday when `Intl` has no week data, though
 * that's wrong for most locales outside North America (e.g. en-GB, fr-FR
 * start on Monday).
 */
export function localeWeekStart(locale: DateLocale): number {
  try {
    const tag = (locale ?? 'en').split('-u-')[0] || 'en';
    const resolved = new Intl.Locale(tag) as Intl.Locale & {
      getWeekInfo?: () => { firstDay?: number };
      weekInfo?: { firstDay?: number };
    };
    // Proposed as a method and shipped as a property first; both are in the
    // wild, and neither is guaranteed to be there at all.
    const info = resolved.getWeekInfo?.() ?? resolved.weekInfo;
    const first = info?.firstDay;
    // `Intl` counts 1 = Monday … 7 = Sunday; `Date.getDay()` counts 0 = Sunday.
    if (typeof first === 'number' && Number.isFinite(first)) return first % 7;
  } catch {
    // No week data in this build.
  }
  return 0;
}

/**
 * The six-week grid for a month. Always six rows so paging months doesn't
 * change the calendar's height (a grid that grows/shrinks a row makes
 * everything below it jump). Leading/trailing cells belong to neighbouring
 * months — caller decides whether to draw them. `system`/`locale` support a
 * Hijri grid, whose month doesn't open on the Gregorian 1st.
 */
export function monthGrid(
  month: Date,
  weekStartsOn: number,
  system: 'gregory' | 'islamic' = 'gregory',
  locale?: DateLocale
): Date[][] {
  const first = startOfCalendarMonth(month, system, locale);
  // How far back to the most recent `weekStartsOn`. The `+ 7` keeps the
  // modulo positive when the week starts later than the first of the month.
  const lead = (first.getDay() - normalizeWeekStart(weekStartsOn) + 7) % 7;
  const start = addDays(first, -lead);

  return Array.from({ length: 6 }, (_unusedWeek, week) =>
    Array.from({ length: 7 }, (_unusedDay, day) => addDays(start, week * 7 + day))
  );
}

/**
 * Formatters, cached for the process lifetime. Building an
 * `Intl.DateTimeFormat` is the expensive part — a Hijri grid needs one per
 * cell twice over, and a year-dropdown jump used to cost tens of thousands
 * of constructions. Failures are cached too, so a locale missing data isn't
 * retried every call.
 */
const formatters = new Map<string, Intl.DateTimeFormat | null>();

function formatter(
  locale: DateLocale,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat | null {
  // Sorted, so two call sites writing the same options in a different order
  // share one entry rather than building two.
  const shape = Object.keys(options)
    .sort()
    .map((key) => `${key}=${String(options[key as keyof Intl.DateTimeFormatOptions])}`)
    .join(',');
  const key = `${locale ?? ''}|${shape}`;

  if (formatters.has(key)) return formatters.get(key) ?? null;

  let made: Intl.DateTimeFormat | null = null;
  try {
    made = new Intl.DateTimeFormat(locale, options);
  } catch {
    made = null;
  }
  formatters.set(key, made);
  return made;
}

function format(date: Date, locale: DateLocale, options: Intl.DateTimeFormatOptions): string | null {
  try {
    return formatter(locale, options)?.format(date) ?? null;
  } catch {
    // Constructing succeeded and formatting still failed — some builds only
    // discover a missing calendar at format time.
    return null;
  }
}

/**
 * A locale tag carrying an explicit calendar and Latin digits. The calendar
 * must go in the *tag*, not the options bag — Hermes's `Intl` doesn't
 * reliably honour `{ calendar: 'gregory' }` as an option, so an Arabic
 * device silently kept answering in Hijri. Any existing extension on the
 * tag is dropped first to avoid a duplicate.
 */
function withCalendar(locale: DateLocale, calendar: 'gregory' | 'islamic'): string {
  const base = (locale ?? 'en').split('-u-')[0] || 'en';
  return `${base}-u-ca-${calendar}-nu-latn`;
}

/**
 * Gregorian formatting, pinned. Without this, asking for a month name in
 * Arabic returns a Hijri one (right for the language, wrong for a Gregorian
 * grid). Digits are pinned too, so caption and cell numbers match.
 */
function formatGregory(
  date: Date,
  locale: DateLocale,
  options: Intl.DateTimeFormatOptions
): string | null {
  return (
    format(date, withCalendar(locale, 'gregory'), options) ??
    // A build that cannot parse the extension at all still gets asked, in the
    // hope that it honours the option instead.
    format(date, locale, { ...options, calendar: 'gregory', numberingSystem: 'latn' })
  );
}

/* -------------------------------------------------------------------------- */
/* Calendar systems                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Which calendar months/days are counted in. `auto` follows the locale
 * (islamic on most Arabic devices) but isn't the default — a grid whose
 * month boundaries move with the device language is a surprise.
 */
export type CalendarSystem = 'gregory' | 'islamic' | 'auto';

/** Year, month and day as the chosen calendar counts them. 1-based month. */
export interface CalendarParts {
  year: number;
  month: number;
  day: number;
}

/** What `auto` resolves to for a locale, falling back to the Gregorian. */
export function resolveCalendar(system: CalendarSystem, locale: DateLocale): 'gregory' | 'islamic' {
  if (system !== 'auto') return system;
  try {
    const resolved = formatter(locale, {})?.resolvedOptions().calendar ?? '';
    return resolved.startsWith('islamic') ? 'islamic' : 'gregory';
  } catch {
    return 'gregory';
  }
}

/**
 * A date's year, month and day in the given calendar, via `formatToParts`
 * (not a parsed string — order/separators are the locale's business).
 * Digits pinned to Latin so parts stay parseable regardless of device
 * language.
 */
export function calendarParts(
  date: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): CalendarParts {
  if (system === 'gregory') {
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
  }
  try {
    const parts = formatter(withCalendar(locale, 'islamic'), {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    })?.formatToParts(date);
    if (!parts) throw new Error('unusable');
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const year = read('year');
    const month = read('month');
    const day = read('day');
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
      throw new Error('unusable');
    }
    return { year, month, day };
  } catch {
    // No islamic data in this build. Gregorian is wrong, but it is coherent —
    // the grid, the caption and the cells will at least agree with each other.
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
  }
}

export function isSameCalendarMonth(
  a: Date,
  b: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): boolean {
  if (system === 'gregory') return isSameMonth(a, b);
  const one = calendarParts(a, system, locale);
  const two = calendarParts(b, system, locale);
  return one.year === two.year && one.month === two.month;
}

/** Whether two days fall in the same year and month of the given calendar. */
function sameCalendarMonthParts(a: CalendarParts, b: CalendarParts): boolean {
  return a.year === b.year && a.month === b.month;
}

/**
 * The first day of the calendar month `date` falls in. Walked back a day at
 * a time (Hijri months are 29 or 30 days depending on the year — better to
 * ask the platform than ship a table). Stops on the *month number changing*,
 * not on day 1 — some observational Islamic calendars skip day 1 entirely
 * (e.g. month 11 day 30 → month 12 day 2), which used to walk the cursor
 * past its step budget and stick on the same month forever.
 */
export function startOfCalendarMonth(
  date: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): Date {
  if (system === 'gregory') return startOfMonth(date);
  let cursor = startOfDay(date);
  const target = calendarParts(cursor, system, locale);
  // 32, not 31: one step more than the longest month, so the loop is bounded
  // by a real answer rather than by running out.
  for (let step = 0; step < 32; step += 1) {
    const previous = addDays(cursor, -1);
    if (!sameCalendarMonthParts(calendarParts(previous, system, locale), target)) {
      return cursor;
    }
    cursor = previous;
  }
  return cursor;
}

/** Days in the calendar month `date` falls in. */
export function daysInCalendarMonth(
  date: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): number {
  if (system === 'gregory') return endOfMonth(date).getDate();
  const start = startOfCalendarMonth(date, system, locale);
  const parts = calendarParts(start, system, locale);
  // The first offset that lands outside this month is its length, whatever the
  // day numbers along the way are called.
  for (let length = 28; length <= 31; length += 1) {
    if (!sameCalendarMonthParts(calendarParts(addDays(start, length), system, locale), parts)) {
      return length;
    }
  }
  return 30;
}

/** Page by whole calendar months, forwards or back. */
export function addCalendarMonths(
  date: Date,
  months: number,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): Date {
  if (system === 'gregory') return addMonths(date, months);
  let cursor = startOfCalendarMonth(date, system, locale);
  for (let step = 0; step < Math.abs(months); step += 1) {
    cursor =
      months > 0
        ? // One past the end of this month is the first of the next.
          addDays(cursor, daysInCalendarMonth(cursor, system, locale))
        : // One before the start of this month is somewhere in the previous
          // one, which then gets walked back to its own first day.
          startOfCalendarMonth(addDays(cursor, -1), system, locale);
  }
  return cursor;
}

/** The day-of-month a cell shows. */
export function calendarDayNumber(
  date: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): number {
  return system === 'gregory' ? date.getDate() : calendarParts(date, system, locale).day;
}

/** "Ramadan 1447" or "March 2026", in whichever calendar is in force. */
export function calendarMonthLabel(
  date: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): string {
  if (system === 'gregory') return monthLabel(date, locale);
  return (
    format(date, withCalendar(locale, 'islamic'), { month: 'long', year: 'numeric' }) ??
    monthLabel(date, locale)
  );
}

/**
 * A calendar's month names in order, for the dropdown. Sampled from a real
 * year in that calendar, not twelve Gregorian firsts — the old code did the
 * latter and got Hijri names in a meaningless order.
 */
export function calendarMonthNames(
  reference: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale,
  style: 'long' | 'short' = 'short'
): string[] {
  if (system === 'gregory') return monthNames(locale, style);
  const names: string[] = [];
  let cursor = startOfCalendarMonth(reference, system, locale);
  // Back to month 1 of this year, then forward through all twelve.
  cursor = addCalendarMonths(cursor, -(calendarParts(cursor, system, locale).month - 1), system, locale);
  for (let month = 0; month < 12; month += 1) {
    names.push(
      format(cursor, withCalendar(locale, 'islamic'), { month: style }) ?? String(month + 1)
    );
    cursor = addCalendarMonths(cursor, 1, system, locale);
  }
  return names;
}

/** The whole date read out, in whichever calendar is in force. */
export function calendarLongDate(
  date: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): string {
  if (system === 'gregory') return longDate(date, locale);
  return (
    format(date, withCalendar(locale, 'islamic'), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }) ?? longDate(date, locale)
  );
}

/** The compact form a trigger shows, in whichever calendar is in force. */
export function calendarShortDate(
  date: Date,
  system: 'gregory' | 'islamic',
  locale: DateLocale
): string {
  if (system === 'gregory') return shortDate(date, locale);
  return (
    format(date, withCalendar(locale, 'islamic'), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }) ?? shortDate(date, locale)
  );
}

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Month names in order, for the caption and its dropdown. */
export function monthNames(locale: DateLocale, style: 'long' | 'short' = 'long'): string[] {
  return MONTHS_EN.map((fallback, month) => {
    const formatted = formatGregory(new Date(2021, month, 1), locale, { month: style });
    return formatted ?? (style === 'short' ? fallback.slice(0, 3) : fallback);
  });
}

/** Column headings, rotated so the first one is `weekStartsOn`. */
export function weekdayNames(
  locale: DateLocale,
  weekStartsOn: number,
  /*
   * `narrow` is a single letter and often repeats (English has T and S
   * twice) — safe only when position disambiguates the column, hence a
   * caller's choice, not the default.
   */
  width: 'short' | 'narrow' = 'short'
): string[] {
  const first = normalizeWeekStart(weekStartsOn);
  // 2021-08-01 was a Sunday, so adding the index lands on each weekday in turn.
  return Array.from({ length: 7 }, (_unused, day) => {
    const index = (day + first) % 7;
    const formatted = formatGregory(new Date(2021, 7, 1 + index), locale, { weekday: width });
    return formatted ?? (width === 'narrow' ? WEEKDAYS_EN[index]![0]! : WEEKDAYS_EN[index]!);
  });
}

/** "March 2026", for the caption. */
export function monthLabel(date: Date, locale: DateLocale): string {
  return (
    formatGregory(date, locale, { month: 'long', year: 'numeric' }) ??
    `${MONTHS_EN[date.getMonth()]} ${date.getFullYear()}`
  );
}

/** "12 March 2026" — the whole date, for a screen reader to read out. */
export function longDate(date: Date, locale: DateLocale): string {
  return (
    formatGregory(date, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) ??
    `${WEEKDAYS_EN[date.getDay()]} ${date.getDate()} ${MONTHS_EN[date.getMonth()]} ${date.getFullYear()}`
  );
}

/** "12 Mar 2026" — the compact form a trigger shows. */
export function shortDate(date: Date, locale: DateLocale): string {
  return (
    formatGregory(date, locale, { day: 'numeric', month: 'short', year: 'numeric' }) ??
    `${date.getDate()} ${MONTHS_EN[date.getMonth()]!.slice(0, 3)} ${date.getFullYear()}`
  );
}
