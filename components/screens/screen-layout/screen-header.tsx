import { View, StyleSheet, ViewStyle } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useParallaxScrollView } from "@/components/ui/parallax-scroll-view/context";
import { ScreenTopBar } from "./screen-top-bar";
import { ScreenSummaryCards } from "./screen-summary-cards";
import { ScreenTabStrip } from "./screen-tab-strip";
import type { ScreenLayoutConfig } from "./types";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MODULES } from "@/lib/modules";

interface ScreenHeaderProps {
  config: ScreenLayoutConfig;
  cardsAreaHeight: number;
  activeTab: string;
  onTabChange: (id: string) => void;
  onSearchChange?: (q: string) => void;
  onSelectChange?: (value: string) => void;
  style?: ViewStyle;
}

export function ScreenHeader({
  config,
  cardsAreaHeight,
  activeTab,
  onTabChange,
  onSearchChange,
  onSelectChange,
  style,
}: ScreenHeaderProps) {
  const { progress } = useParallaxScrollView();
  const { md } = useBreakpoint();
  const insets = useSafeAreaInsets();

  const collapsibleStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [cardsAreaHeight, 0]),
    opacity: interpolate(progress.value, [0, 0.55], [1, 0]),
  }));

  const extraCollapsibleStyle = useAnimatedStyle(() => ({
    height: interpolate(
      progress.value,
      [0, 1],
      [config.headerExtraHeight ?? 0, 0],
    ),
    opacity: interpolate(progress.value, [0, 0.55], [1, 0]),
  }));

  const hasTabs = (config.tabs?.length ?? 0) > 0;

  // Resolve the action icon: explicit config wins, else the module's quick action.
  const actionIcon =
    config.action?.icon ?? MODULES[config.module].quickAction?.sfSymbol;

  return (
    // No overflow:"hidden" here — the stickyHeader parent already clips externally.
    // Removing it prevents the tab-strip indicator from being cut off at the bottom edge.
    <Animated.View
      style={[styles.container, { paddingTop: insets.top + 10 }, style]}
    >
      <ScreenTopBar
        title={config.title}
        subtitle={config.subtitle}
        action={config.action}
        actionIcon={actionIcon}
        topBarRight={config.topBarRight}
        onSearchChange={onSearchChange}
        onSelectChange={onSelectChange}
      />

      {config.headerExtra ? (
        <Animated.View style={[styles.collapsible, extraCollapsibleStyle]}>
          {config.headerExtra}
        </Animated.View>
      ) : null}

      {(config.summaryCards?.length ?? 0) > 0 ? (
        // overflow:"hidden" as a static style (not in the worklet) so iOS doesn't create
        // a compositing layer that clips the adjacent tab-strip sibling.
        <Animated.View style={[styles.collapsible, collapsibleStyle]}>
          <View style={styles.cardsContainer}>
            <ScreenSummaryCards cards={config.summaryCards!} />
          </View>
        </Animated.View>
      ) : null}

      {hasTabs ? (
        <ScreenTabStrip
          tabs={config.tabs!}
          activeTab={activeTab}
          onTabChange={onTabChange}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  collapsible: {
    overflow: "hidden",
  },
  cardsContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
