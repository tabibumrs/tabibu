import { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useHeaderMeasurements } from "react-native-collapsible-tab-view";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import { ScreenTopBar } from "@/components/screens/screen-layout/screen-top-bar";
import { ScreenSummaryCards } from "@/components/screens/screen-layout/screen-summary-cards";
import { MODULES } from "@/lib/modules";
import type { ScreenLayoutConfig } from "@/types/screen-layout";

const HEADER_TOP_EXTRA = 10;

interface ScreenLayoutTabsHeaderProps {
  config: ScreenLayoutConfig;
  cardsAreaHeight: number;
  expandedHeight: number;
  collapsedHeight: number;
  onSearchChange?: (q: string) => void;
  onSelectChange?: (value: string) => void;
}

export function ScreenLayoutTabsHeader({
  config,
  cardsAreaHeight,
  expandedHeight,
  collapsedHeight,
  onSearchChange,
  onSelectChange,
}: ScreenLayoutTabsHeaderProps) {
  const { top } = useHeaderMeasurements();
  const { md } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const pinned = useUIStore((s) => s.sidebarPinned);

  // How far the library translates the header: 0 (expanded) → -collapseRange (collapsed).
  const collapseRange = expandedHeight - collapsedHeight;

  // ScreenTopBar compensation: as the header translates up by X, move the top bar
  // DOWN by X so it stays at its original screen position.
  // Uses top.value directly (no derived value) to avoid layout-recalculation feedback loops.
  const topBarStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(
          top.value,
          [0, -collapseRange],
          [0, collapseRange],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  // Bio strip / cards: fade out as the header collapses.
  // No height animation — height changes trigger layout recalculations that feed back
  // into top.value and cause jitter. Opacity is a pure visual change with no layout impact.
  const collapsibleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      top.value,
      [0, -(collapseRange * 0.55)],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  // Sidebar left-padding animation — same as ScreenLayout.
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
  }));

  const actionIcon =
    config.action?.icon ?? MODULES[config.module]?.quickAction?.sfSymbol;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          paddingTop: insets.top + HEADER_TOP_EXTRA,
          paddingRight: md ? 32 : 16,
        },
        contentStyle,
      ]}
    >
      {/* Compensation translateY keeps the top bar at its original screen position
          while the library slides the header container upward. */}
      <Animated.View style={topBarStyle}>
        <ScreenTopBar
          title={config.title}
          subtitle={config.subtitle}
          action={config.action}
          actionIcon={actionIcon}
          topBarRight={config.topBarRight}
          onSearchChange={onSearchChange}
          onSelectChange={onSelectChange}
        />
      </Animated.View>

      {config.headerExtra ? (
        <Animated.View style={collapsibleStyle}>
          {config.headerExtra}
        </Animated.View>
      ) : null}

      {(config.summaryCards?.length ?? 0) > 0 ? (
        <Animated.View style={collapsibleStyle}>
          <View style={styles.cardsContainer}>
            <ScreenSummaryCards cards={config.summaryCards!} />
          </View>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  cardsContainer: {
    paddingVertical: 8,
  },
});
