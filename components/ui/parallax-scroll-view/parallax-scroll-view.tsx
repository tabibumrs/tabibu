import type { PropsWithChildren, ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  clamp,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useAnimatedRef,
  useScrollOffset,
  useSharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import { ThemedView } from "@/components/ui/themed-view/themed-view";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useThemeColor } from "@/hooks/use-theme-color";
import {
  ParallaxScrollViewContext,
  type ParallaxScrollViewContextValue,
} from "./context";

const DEFAULT_expandedHeight = 250;
const DEFAULT_COLLAPSED_HEIGHT = 80;

type Props = PropsWithChildren<{
  headerImage: ReactElement;
  headerBackgroundColor: { dark: string; light: string };
  /**
   * When true the header sticks to the top and collapses as the user scrolls,
   * rather than scrolling away with the content.
   */
  sticky?: boolean;
  /**
   * Height of the header when fully expanded.
   * @default 250
   */
  expandedHeight?: number;
  /**
   * Height of the header when fully collapsed (sticky mode only).
   * @default 80
   */
  collapsedHeight?: number;
  className?: string;
}>;

export default function ParallaxScrollView({
  children,
  headerImage,
  headerBackgroundColor,
  sticky = false,
  expandedHeight = DEFAULT_expandedHeight,
  collapsedHeight = DEFAULT_COLLAPSED_HEIGHT,
  className,
}: Props) {
  const backgroundColor = useThemeColor({}, "background");
  const colorScheme = useColorScheme() ?? "light";

  const scrollY = useSharedValue(0);

  const collapseRange = expandedHeight - collapsedHeight;

  const progress = useDerivedValue(() =>
    clamp(scrollY.value / collapseRange, 0, 1),
  );

  // ─── Non-sticky (classic parallax) ───────────────────────────────────────
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollOffset = useScrollOffset(scrollRef);

  const parallaxHeaderStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(
          scrollOffset.value,
          [-expandedHeight, 0, expandedHeight],
          [-expandedHeight / 2, 0, expandedHeight * 0.75],
        ),
      },
      {
        scale: interpolate(
          scrollOffset.value,
          [-expandedHeight, 0, expandedHeight],
          [2, 1, 1],
        ),
      },
    ],
  }));

  // ─── Sticky mode ─────────────────────────────────────────────────────────
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const stickyHeaderStyle = useAnimatedStyle(() => {
    const height = interpolate(
      progress.value,
      [0, 1],
      [expandedHeight, collapsedHeight],
    );
    // Scale the header container upward when the user overscrolls (pulls down).
    // translateY is intentionally absent — the header is position:absolute at top:0
    // and translating it would move it off-screen during normal scroll.
    const scale = interpolate(
      clamp(scrollY.value, -80, 0),
      [-80, 0],
      [1.08, 1],
    );
    return { height, transform: [{ scale }] };
  });

  // Shared context value for child elements to consume via useParallaxScrollView().
  const contextValue: ParallaxScrollViewContextValue = {
    scrollY,
    progress,
    expandedHeight: expandedHeight,
    collapsedHeight,
    isSticky: sticky,
  };

  if (sticky) {
    return (
      <ParallaxScrollViewContext.Provider value={contextValue}>
        <View style={styles.stickyContainer} className={className}>
          <Animated.View
            style={[
              styles.stickyHeader,
              { backgroundColor: headerBackgroundColor[colorScheme] },
              stickyHeaderStyle,
            ]}
          >
            {headerImage}
          </Animated.View>
          <Animated.ScrollView
            style={{ backgroundColor, flex: 1 }}
            contentContainerStyle={{ paddingTop: expandedHeight }}
            scrollEventThrottle={16}
            onScroll={scrollHandler}
          >
            <ThemedView style={styles.content}>{children}</ThemedView>
          </Animated.ScrollView>
        </View>
      </ParallaxScrollViewContext.Provider>
    );
  }

  return (
    <ParallaxScrollViewContext.Provider value={contextValue}>
      <Animated.ScrollView
        ref={scrollRef}
        style={{ backgroundColor, flex: 1 }}
        scrollEventThrottle={16}
        className={className}
      >
        <Animated.View
          style={[
            styles.header,
            {
              height: expandedHeight,
              backgroundColor: headerBackgroundColor[colorScheme],
            },
            parallaxHeaderStyle,
          ]}
        >
          {headerImage}
        </Animated.View>
        <ThemedView style={styles.content}>{children}</ThemedView>
      </Animated.ScrollView>
    </ParallaxScrollViewContext.Provider>
  );
}

const styles = StyleSheet.create({
  stickyContainer: {
    flex: 1,
  },
  stickyHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
    zIndex: 10,
  },
  header: {
    overflow: "hidden",
  },
  content: {
    flex: 1,
    padding: 32,
    gap: 16,
    overflow: "hidden",
  },
});
