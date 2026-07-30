import { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useHeaderMeasurements } from "react-native-collapsible-tab-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import { ScreenHeaderGradient } from "@/components/screens/screen-layout/screen-header-gradient";
import { ScreenHeaderRow } from "@/components/screens/screen-layout/screen-header-row";
import type { ScreenLayoutConfig } from "@/types/screen-layout";

interface ScreenLayoutTabsHeaderProps {
  config: ScreenLayoutConfig;
  cardsAreaHeight: number;
  expandedHeight: number;
  collapsedHeight: number;
  activeTab: string;
  onTabPress: (name: string) => void;
  onSearchChange?: (q: string) => void;
}

export function ScreenLayoutTabsHeader({
  config,
  cardsAreaHeight,
  expandedHeight,
  collapsedHeight,
  activeTab,
  onTabPress,
  onSearchChange,
}: ScreenLayoutTabsHeaderProps) {
  const { top } = useHeaderMeasurements();
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);
  // A screen with no summaryCards/headerExtra has expandedHeight ===
  // collapsedHeight — a zero-span input range makes every interpolate()
  // call built from it divide by zero (NaN), independent of how `top` is
  // consumed. Floor it at 1: `top` never moves in that case anyway (nothing
  // to collapse), so this only prevents NaN, it doesn't change behavior.
  const collapseSpan = Math.max(expandedHeight - collapsedHeight, 1);

  // `top` is passed straight through to ScreenHeaderRow, un-derived. It's
  // the library's own shared value, going 0 (expanded) -> -collapseSpan
  // (collapsed) — deriving a new value from it (e.g. normalizing to 0->1 via
  // useDerivedValue) can create a feedback loop: a style update triggers a
  // layout pass that feeds back into the library's own position tracking,
  // jittering the whole header. ScreenHeaderRow's collapseRange prop
  // describes this range so every interpolate call normalizes it inline
  // instead of through an intermediate derived value.
  const collapseRange: [number, number] = [0, -collapseSpan];

  // Exactly collapsedHeight, not a pixel more — ScreenHeaderRow's own
  // paddingTop is just insets.top, so collapsedHeight already equals the
  // row's true bottom edge exactly, and the mobile tab strip (in
  // screen-layout-tabs.tsx's renderTabBar) settles at exactly that same
  // value too (it's what's passed as minHeaderHeight to Tabs.Container).
  // Any overshoot here physically overlaps the tab strip's own area, and
  // that can't be fixed with zIndex — see ScreenHeaderGradient's height doc
  // comment for why.
  const gradientHeight = collapsedHeight;

  // Sidebar left-padding animation — unrelated to header collapse, tracks
  // the desktop rail's expand/pin state. Same pattern as screen-layout.tsx.
  const extraPaddingLeft = md ? 16 : 0;
  const targetPaddingLeft = md ? (pinned ? 260 : 72) : 16;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);
  const contentStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value + extraPaddingLeft,
    paddingRight: md ? 32 : 16,
  }));

  return (
    <>
      <ScreenHeaderGradient />
      <Animated.View style={[contentStyle, { zIndex: 3 }]}>
        <ScreenHeaderRow
          config={config}
          collapse={top}
          collapseRange={collapseRange}
          cardsAreaHeight={cardsAreaHeight}
          onSearchChange={onSearchChange}
          tabsSlot={
            config.tabs?.length
              ? { tabs: config.tabs, activeTab, onTabPress }
              : undefined
          }
          compensateRowTranslateY
        />
      </Animated.View>
    </>
  );
}
