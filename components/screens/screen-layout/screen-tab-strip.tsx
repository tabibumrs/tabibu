import { useWindowDimensions } from "react-native";
import { FilterStrip } from "@/components/ui/filter-strip";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import type { ScreenTabConfig } from "@/types/screen-layout";
import { MD_MAX_WIDTH } from "./constants";

interface ScreenTabStripProps {
  tabs: ScreenTabConfig[];
  activeTab: string;
  onTabChange: (id: string) => void;
  /** Wide-header (md+) rendering — capped width, no side margin. */
  wide?: boolean;
  /**
   * md+ only — genuine remaining space after title/actions, measured by
   * ScreenHeaderRow. Falls back to MD_MAX_WIDTH before the first
   * measurement lands.
   */
  maxWidth?: number;
}

/**
 * The screen's tab strip — FilterStrip's `segment` variant. `bare`: every
 * caller already draws the glass bubble around it. The selection flips in
 * the press frame; the (heavy) tab switch follows in a transition, so the
 * strip never waits on the tab it's switching to.
 */
export function ScreenTabStrip({
  tabs,
  activeTab,
  onTabChange,
  wide,
  maxWidth: maxWidthProp,
}: ScreenTabStripProps) {
  const { width } = useWindowDimensions();
  // Cap explicitly against the window — a margin alone doesn't stop a wide
  // tab set overflowing past the screen edge.
  const maxWidth = wide
    ? (maxWidthProp ?? MD_MAX_WIDTH)
    : width - PILL_MARGIN * 3.5;

  return (
    <FilterStrip
      variant="segment"
      bare
      options={tabs.map((t) => ({ value: t.id, label: t.label }))}
      value={activeTab}
      onChange={onTabChange}
      maxWidth={maxWidth}
      className={wide ? undefined : "mx-1 self-center"}
      accessibilityLabel="Tabs"
    />
  );
}
