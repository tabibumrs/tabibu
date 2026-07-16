import { View, StyleSheet, ViewStyle } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useParallaxScrollView } from "@/components/ui/parallax-scroll-view/context";
import { ScreenTopBar } from "./screen-top-bar";
import { ScreenSummaryCards } from "./screen-summary-cards";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MODULES } from "@/lib/modules";

interface ScreenHeaderProps {
  config: ScreenLayoutConfig;
  cardsAreaHeight: number;
  onSearchChange?: (q: string) => void;
  onSelectChange?: (value: string) => void;
  style?: ViewStyle;
}

export function ScreenHeader({
  config,
  cardsAreaHeight,
  onSearchChange,
  onSelectChange,
  style,
}: ScreenHeaderProps) {
  const { progress } = useParallaxScrollView();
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

  const actionIcon =
    config.action?.icon ?? MODULES[config.module].quickAction?.sfSymbol;

  return (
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
        showBack={config.showBack}
        backLabel={config.backLabel}
      />

      {config.headerExtra ? (
        <Animated.View style={[styles.collapsible, extraCollapsibleStyle]}>
          {config.headerExtra}
        </Animated.View>
      ) : null}

      {(config.summaryCards?.length ?? 0) > 0 ? (
        <Animated.View style={[styles.collapsible, collapsibleStyle]}>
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
  collapsible: {
    overflow: "hidden",
  },
  cardsContainer: {
    paddingVertical: 8,
  },
});
