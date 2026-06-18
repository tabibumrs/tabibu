import { View, StyleSheet } from "react-native";
import { Image } from "expo-image";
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

const DEFAULT_HEADER_IMAGE = require("@/assets/images/partial-react-logo.png");

interface ScreenHeaderProps {
  config: ScreenLayoutConfig;
  cardsAreaHeight: number;
  activeTab: string;
  onTabChange: (id: string) => void;
  onSearchChange?: (q: string) => void;
  onSelectChange?: (value: string) => void;
}

export function ScreenHeader({
  config,
  cardsAreaHeight,
  activeTab,
  onTabChange,
  onSearchChange,
  onSelectChange,
}: ScreenHeaderProps) {
  const { progress } = useParallaxScrollView();
  const { md } = useBreakpoint();
  const insets = useSafeAreaInsets();

  const collapsibleStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [cardsAreaHeight, 0]),
    opacity: interpolate(progress.value, [0, 0.55], [1, 0]),
  }));

  const hasTabs = (config.tabs?.length ?? 0) > 0;

  return (
    // No overflow:"hidden" here — the stickyHeader parent already clips externally.
    // Removing it prevents the tab-strip indicator from being cut off at the bottom edge.
    <View
      style={[
        styles.container,
        { paddingLeft: md ? 72 : 0, paddingTop: insets.top + 10 },
      ]}
    >
      <Image
        source={config.headerImage ?? DEFAULT_HEADER_IMAGE}
        style={StyleSheet.absoluteFillObject}
        blurRadius={config.headerBlur ?? 20}
        contentFit="cover"
      />

      <ScreenTopBar
        title={config.title}
        action={config.action}
        topBarRight={config.topBarRight}
        onSearchChange={onSearchChange}
        onSelectChange={onSelectChange}
      />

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
    </View>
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
