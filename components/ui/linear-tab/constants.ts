/** Expanded overflow rows are laid out as a grid to keep the panel compact —
 * a vertical list of full-width rows wastes most of the pill's width. */
export const GRID_COLUMNS = 3;

/** One grid cell: vertical padding + icon + label line. */
export const GRID_ITEM_HEIGHT = 68;

/** Gap between grid rows/columns, and the menu's own vertical padding. */
export const GRID_GAP = 8;
export const GRID_PADDING = 8;

/** Velocity (px/s) a vertical flick must exceed to toggle the pill. */
export const FLICK_VELOCITY = 500;

/** Total height the expanded menu area needs for `count` items laid out at
 * `columns` (defaults to the module-overflow menu's own 3) — e.g. the
 * draft inbox reuses this at `columns={1}` for its single-column list. */
export function expandedMenuHeight(
  count: number,
  columns: number = GRID_COLUMNS,
): number {
  const rows = Math.ceil(count / columns);
  if (rows === 0) return 0;
  return (
    rows * GRID_ITEM_HEIGHT + (rows - 1) * GRID_GAP + GRID_PADDING * 2
  );
}
