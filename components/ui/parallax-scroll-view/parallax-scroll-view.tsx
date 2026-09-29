import type { PropsWithChildren, ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  clamp,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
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
import { useBreakpoint } from "@/hooks/use-breakpoint";

const DEFAULT_expandedHeight = 250;
const DEFAULT_COLLAPSED_HEIGHT = 80;

type Props = PropsWithChildren<{
  headerImage: ReactElement;
  /**
   * Solid fill behind the header. Omit to let it stay transparent — content
   * scrolls genuinely behind the header box, with only the header's own
   * children (e.g. a gradient, blur-pill controls) providing contrast. Only
   * pass this for a header that's meant to read as an opaque, separate block.
   */
  headerBackgroundColor?: { dark: string; light: string };
  /**
   * Solid fill behind the scrollable content itself (distinct from
   * headerBackgroundColor above, which is the header box only). Defaults
   * to the global theme "background" token.
   */
  backgroundColor?: string;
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
  backgroundColor: backgroundColorProp,
  sticky = false,
  expandedHeight = DEFAULT_expandedHeight,
  collapsedHeight = DEFAULT_COLLAPSED_HEIGHT,
  className,
}: Props) {
  const themeBackground = useThemeColor("background");
  const backgroundColor = backgroundColorProp ?? themeBackground;
  const colorScheme = useColorScheme() ?? "light";

  const scrollY = useSharedValue(0);
  const { md } = useBreakpoint();

  const collapseRange = expandedHeight - collapsedHeight;

  // collapseRange is 0 for a screen with no summaryCards/headerExtra (expandedHeight
  // === collapsedHeight) — scrollY.value / 0 is NaN/Infinity, which used to be
  // harmless since only conditionally-rendered content consumed `progress`, but
  // now the always-rendered title/gradient consume it unconditionally too.
  const progress = useDerivedValue(() =>
    collapseRange > 0 ? clamp(scrollY.value / collapseRange, 0, 1) : 0,
  );

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  // ─── Non-sticky (classic parallax) ───────────────────────────────────────
  const parallaxHeaderStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(
          scrollY.value,
          [-expandedHeight, 0, expandedHeight],
          [-expandedHeight / 2, 0, expandedHeight * 0.75],
        ),
      },
      {
        scale: interpolate(
          scrollY.value,
          [-expandedHeight, 0, expandedHeight],
          [2, 1, 1],
        ),
      },
    ],
  }));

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
      paddingHorizontal: md ? 32 : 16,
    },
    header: {
      overflow: "hidden",
    },
    content: {
      flex: 1,
      padding: md ? 32 : 16,
      gap: 16,
      overflow: "hidden",
    },
  });

  if (sticky) {
    return (
      <ParallaxScrollViewContext.Provider value={contextValue}>
        <View style={styles.stickyContainer} className={className}>
          <Animated.View
            style={[
              styles.stickyHeader,
              {
                backgroundColor: headerBackgroundColor
                  ? headerBackgroundColor[colorScheme]
                  : "transparent",
              },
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
        style={{ backgroundColor, flex: 1 }}
        scrollEventThrottle={16}
        onScroll={scrollHandler}
        className={className}
      >
        <Animated.View
          style={[
            styles.header,
            {
              height: expandedHeight,
              backgroundColor: headerBackgroundColor
                ? headerBackgroundColor[colorScheme]
                : "transparent",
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
