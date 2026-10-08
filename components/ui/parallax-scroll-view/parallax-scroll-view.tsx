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
   * False when a child owns its own scroll instead — a VirtualizedList (e.g.
   * FlashList) can't nest inside this component's own ScrollView, so
   * `{children}` renders in a plain `View` instead. That child should mutate
   * `useParallaxScrollView().scrollY.value` from its own plain (non-worklet)
   * `onScroll` callback to keep the header-collapse animation in sync — NOT
   * by trying to reuse this component's own internal
   * `useAnimatedScrollHandler` result across the component boundary, which
   * throws ("[Worklets] Cannot copy value of type `WorkletEventHandlerNative`")
   * once it reaches a `Animated.createAnimatedComponent`-wrapped list.
   * @default true
   */
  scrollable?: boolean;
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
  scrollable = true,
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
          {scrollable ? (
            <Animated.ScrollView
              style={{ backgroundColor, flex: 1 }}
              contentContainerStyle={{ paddingTop: expandedHeight }}
              scrollEventThrottle={16}
              onScroll={scrollHandler}
            >
              <ThemedView style={[styles.content, { backgroundColor }]}>
                {children}
              </ThemedView>
            </Animated.ScrollView>
          ) : (
            // The child owns its own scroll (e.g. a FlashList mutating
            // useParallaxScrollView().scrollY.value from its own onScroll) —
            // no ScrollView/ThemedView content wrapper here, since that
            // child needs the full box to itself and must apply the
            // expandedHeight offset via its own contentContainerStyle, not
            // one imposed on it from outside.
            <View style={{ backgroundColor, flex: 1 }}>{children}</View>
          )}
        </View>
      </ParallaxScrollViewContext.Provider>
    );
  }

  if (!scrollable) {
    // Classic parallax (non-sticky) has no external-scroll consumer today —
    // the header's own translateY/scale is driven by `scrollY`, which only
    // a wired-up child can still supply. Same contract as the sticky branch
    // above: no ScrollView, no content wrapper, child owns the box.
    return (
      <ParallaxScrollViewContext.Provider value={contextValue}>
        <View style={{ backgroundColor, flex: 1 }} className={className}>
          {children}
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
        <ThemedView style={[styles.content, { backgroundColor }]}>
          {children}
        </ThemedView>
      </Animated.ScrollView>
    </ParallaxScrollViewContext.Provider>
  );
}
