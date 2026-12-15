// Height of the top bar row itself (title/back button/actions/tabs on md+),
// shared by the plain and tabbed header variants' expandedHeight/
// collapsedHeight math and by the search takeover's own minHeight.
export const TOP_BAR_H = 70;

// Per-icon touch slot within the shared actions pill (used for both layout
// and the md+ capacity/overflow math) — not an individual button's own size,
// since icons don't have their own backdrop/border (see ActionsPillContainer
// in screen-actions-row.tsx). Also drives the search-idle-button width in
// screen-search-takeover.tsx's morph animation.
export const ACTION_BTN_SIZE = 44;
export const ACTION_GAP = 2;
// screen-actions-row.tsx: height of the shared actions pill container
// itself (taller than ACTION_BTN_SIZE so icons have breathing room inside it).
export const PILL_HEIGHT = 44;

// Summary-card grid sizing, read through useSummaryCardsLayout
// (summary-cards-layout.ts) by every header variant and the grid itself.
// CARD_H derivation: padding(2×16) + icon row(32) + gap(10) + value(36) +
// gap(10) + bottom row — badge / mini chart(28) = 148. SummaryCard renders
// at exactly this height, so the expanded header always fits it.
export const CARD_H = 148;
export const CARD_GAP = 12;
export const CARDS_PADDING = 16;
// Collapsed summary cards: each shrinks into a pill (icon + figure) in one
// horizontally scrollable row pinned under the title bar. PILL_ROW_H is the
// height that row keeps reserved in the collapsed header; CARD_RADIUS fits
// both shapes (a full pill at PILL_HEIGHT, near the old 24pt card corners),
// so the glass behind a card never animates its radius.
export const PILL_ROW_H = 52;
// How far the collapsed pill row tucks up into the title bar: the row's
// controls are PILL_HEIGHT tall and centred in TOP_BAR_H, so its bottom
// strip is empty once the title has shrunk — the pills start just under
// the buttons instead of under the whole bar.
export const PILL_ROW_TUCK = (TOP_BAR_H - PILL_HEIGHT) / 2.5;
export const PILL_GAP = 8;
export const PILL_PAD_X = 6;
export const CARD_RADIUS = 22;
// How far the icon chip and the big figure scale down into the pill — the
// same uniform shrink the mobile title does (MOBILE_MIN_SCALE).
export const PILL_ICON_SCALE = 0.875;
export const PILL_VALUE_SCALE = 0.55;

// Extra breathing room the header adds above the top bar's own content
// (below the safe-area inset) when computing expandedHeight/collapsedHeight.
export const HEADER_TOP_EXTRA = 10;

// screen-header-row.tsx: gap between title/tabs/actions in the top row, and
// the minimum width reserved for the tab strip on md+ before actions are
// allowed to claim more room (tabs should dominate available space).
export const ROW_GAP = 12;
export const TABS_MIN_WIDTH = 120;

// screen-search-takeover.tsx: target width the md+ search pill morphs to
// when expanded (from ACTION_BTN_SIZE, its collapsed/idle width).
export const WIDE_MAX_WIDTH = 420;

// screen-tab-strip.tsx: pill height, its own md+ width cap (before a real
// measurement from ScreenHeaderRow lands), and the breathing room past a
// tab's edge when auto-scrolling it into view.
export const TAB_STRIP_H = 44;
export const MD_MAX_WIDTH = 480;
export const SCROLL_MARGIN = 16;

// screen-title.tsx: how far the mobile title scales down (to this fraction
// of its original size) as the header fully collapses.
export const MOBILE_MIN_SCALE = 0.78;

/**
 * Given the full [expanded, collapsed] range of a raw collapse-driving
 * shared value, returns the sub-range covering the first `fraction` of the
 * transition — e.g. partialRange([0, -120], 0.4) => [0, -48]. Used to scale
 * fade/scale interpolations without normalizing the source value itself
 * (see screen-header-row.tsx's collapseRange doc comment for why).
 */
export function partialRange(
  collapseRange: [number, number],
  fraction: number,
): [number, number] {
  const [start, end] = collapseRange;
  return [start, start + (end - start) * fraction];
}
