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
  // collapsedHeight — a zero-span range makes interpolate() divide by zero.
  // Floor at 1; `top` never moves in that case anyway, so this only
  // prevents NaN.
  const collapseSpan = Math.max(expandedHeight - collapsedHeight, 1);

  // `top` is passed straight through, un-derived — it's the library's own
  // shared value (0 expanded -> -collapseSpan collapsed). Deriving a new
  // value from it (e.g. via useDerivedValue) can create a feedback loop
  // that jitters the header; `collapseRange` lets interpolate calls
  // normalize it inline instead.
  const collapseRange: [number, number] = [0, -collapseSpan];

  // Sidebar left-padding animation — unrelated to header collapse, tracks
  // the desktop rail's expand/pin state. Same pattern as screen-layout.tsx.
  const extraPaddingLeft = md ? 16 : 0;
  const targetPaddingLeft = config.ignoreSidebarInset
    ? 16
    : md
      ? pinned
        ? 260
        : 72
      : 16;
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
      {/* Exactly expandedHeight tall: the collapsible-tab-view slides the
          header by its *measured* height minus minHeaderHeight, so content
          shorter than expandedHeight (it doesn't draw HEADER_TOP_EXTRA)
          stopped the slide short of collapseRange — the summary cards never
          finished shrinking into one pill row, and sat low enough for the
          tab strip below to cover them. */}
      <Animated.View
        style={[contentStyle, { zIndex: 3, height: expandedHeight }]}
      >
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
