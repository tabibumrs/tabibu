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

// Summary-card grid sizing, shared by the plain (screen-layout.tsx) and
// tabbed (screen-layout-tabs/) header variants' cardsAreaHeight calc.
// CARD_H derivation: padding(28) + header(24) + 2×gap(6) + value(28) +
// footer(16) = 124 (see summary-card.tsx's own layout for the breakdown).
export const CARD_H = 124;
export const CARD_GAP = 12;
export const CARDS_PADDING = 16;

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
export const TAB_STRIP_H = 40;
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
