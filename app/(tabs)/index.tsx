import { Image } from "expo-image";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import ParallaxScrollView, {
  useParallaxScrollView,
} from "@/components/ui/parallax-scroll-view";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ThemedView } from "@/components/ui/themed-view/themed-view";
import { MaskedText } from "@/components/ui/masked-text";

/**
 * Demonstrates useParallaxScrollView — rendered inside the ParallaxScrollView
 * context, so it can read `progress` (0 = expanded, 1 = collapsed) to drive
 * animations on the UI thread with zero JS overhead.
 */
function StickyDemoHeader() {
  const { progress } = useParallaxScrollView();

  // Hero image fades out and scales down as the header collapses.
  const heroStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6, 1], [1, 0.4, 0]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 0.88]) }],
  }));

  // Compact title slides up and fades in once the header is mostly collapsed.
  const compactStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.55, 1], [0, 1]),
    transform: [
      { translateY: interpolate(progress.value, [0.55, 1], [10, 0]) },
    ],
  }));

  return (
    <View style={headerStyles.wrapper}>
      {/* Large hero — visible when expanded */}
      <Animated.View style={[StyleSheet.absoluteFill, heroStyle]}>
        <Image
          source={require("@/assets/images/partial-react-logo.png")}
          style={headerStyles.reactLogo}
        />
      </Animated.View>

      {/* Compact bar — visible when collapsed */}
      <Animated.View style={[headerStyles.compactBar, compactStyle]}>
        <ThemedText type="defaultSemiBold" lightColor="#fff" darkColor="#fff">
          Tabibu — Home
        </ThemedText>
        <ThemedText
          style={headerStyles.compactSub}
          lightColor="rgba(255,255,255,0.7)"
          darkColor="rgba(255,255,255,0.7)"
        >
          {Platform.select({ ios: "iOS", android: "Android", web: "Web" })}
        </ThemedText>
      </Animated.View>
    </View>
  );
}

export default function HomeScreen() {
  return (
    <ParallaxScrollView
      sticky
      collapsedHeight={Platform.select({ ios: 120, android: 120, web: 72 })}
      headerBackgroundColor={{ light: "#A1CEDC", dark: "#1D3D47" }}
      headerImage={<StickyDemoHeader />}
    >
      <ThemedView style={styles.titleContainer}>
        <MaskedText type="title" toggle>
          Welcome to Tabibu!
        </MaskedText>
      </ThemedView>
      <ThemedView style={styles.stepContainer}>
        <ThemedText type="subtitle">Step 1: Try it</ThemedText>
        <ThemedText>
          Edit{" "}
          <ThemedText type="defaultSemiBold">app/(tabs)/index.tsx</ThemedText>{" "}
          to see changes. Press{" "}
          <ThemedText type="defaultSemiBold">
            {Platform.select({
              ios: "cmd + d",
              android: "cmd + m",
              web: "F12",
            })}
          </ThemedText>{" "}
          to open developer tools.
        </ThemedText>
      </ThemedView>
      <ThemedView style={styles.stepContainer}>
        <ThemedText type="subtitle">Step 2: Explore</ThemedText>
        <ThemedText>
          Tap the Explore tab to compare the classic parallax with the sticky
          header you see above.
        </ThemedText>
      </ThemedView>
      <ThemedView style={styles.stepContainer}>
        <ThemedText type="subtitle">Step 3: Scroll up</ThemedText>
        <ThemedText>
          Scroll back to the top to see the header expand again. The hero image
          fades in and the compact title fades out.
        </ThemedText>
      </ThemedView>
    </ParallaxScrollView>
  );
}

const headerStyles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  reactLogo: {
    height: 178,
    width: 290,
    bottom: 0,
    left: 0,
    position: "absolute",
  },
  compactBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 2,
  },
  compactSub: {
    fontSize: 11,
  },
});

const styles = StyleSheet.create({
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepContainer: {
    gap: 8,
    marginBottom: 8,
    height: 1200,
  },
});
