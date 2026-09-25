export interface SegmentControlItem {
  id: string;
  /** SF Symbol name, passed straight to IconSymbol. */
  icon: string;
  label: string;
  /** Fires when this segment is picked — by tap or by a drag that ends over
   * it. Per-item rather than a single `onSelect(id)` on the control, so a
   * segment can do something other than "select a value": e.g. one segment
   * toggling an overflow menu open/closed instead of navigating. */
  onSelect: () => void;
}

export interface SegmentControlProps {
  items: SegmentControlItem[];
  /** The currently active item's id — not necessarily one of `items` (e.g.
   * the active module is off-screen in the overflow menu), in which case no
   * segment is highlighted. */
  selectedId: string;
  activeColor: string;
  inactiveColor: string;
  /** @default 24 */
  iconSize?: number;
}
