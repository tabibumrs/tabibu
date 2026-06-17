import { View, StyleSheet } from "react-native";
import { Image } from "expo-image";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useParallaxScrollView } from "@/components/ui/parallax-scroll-view/context";
import { ScreenTopBar, TOP_BAR_H } from "./screen-top-bar";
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
}

export function ScreenHeader({
  config,
  cardsAreaHeight,
  activeTab,
  onTabChange,
}: ScreenHeaderProps) {
  const { progress } = useParallaxScrollView();
  const { md } = useBreakpoint();
  const insets = useSafeAreaInsets();

  const collapsibleStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [cardsAreaHeight, 0]),
    opacity: interpolate(progress.value, [0, 0.55], [1, 0]),
    overflow: "hidden",
  }));

  const hasTabs = (config.tabs?.length ?? 0) > 0;

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      overflow: "hidden",
      paddingLeft: md ? 72 : 0,
      paddingTop: insets.top + 10,
    },
    cardsContainer: {
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
  });

  return (
    <View style={styles.container}>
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
      />

      {(config.summaryCards?.length ?? 0) > 0 ? (
        <Animated.View style={collapsibleStyle}>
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
