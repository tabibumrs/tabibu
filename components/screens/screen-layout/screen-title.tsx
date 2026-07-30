import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { useRouter } from "expo-router";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { useThemeColor } from "@/hooks/use-theme-color";
import { partialRange, MOBILE_MIN_SCALE } from "./constants";

/**
 * Mobile title — one Text, scales down in place and stays pinned at the top
 * as the user scrolls (not a crossfade between two renders, no separate
 * hero region). Subtitle fades out via opacity as it shrinks. No background
 * at any state — legibility comes from ScreenHeaderGradient.
 */
export function ScreenTitleMobile({
  title,
  subtitle,
  collapse,
  collapseRange,
  className,
}: {
  title: string;
  subtitle?: string;
  collapse: SharedValue<number>;
  collapseRange: [number, number];
  className?: string;
}) {
  const titleStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(
          collapse.value,
          collapseRange,
          [1, MOBILE_MIN_SCALE],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));
  const subtitleFadeRange = partialRange(collapseRange, 0.4);
  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      collapse.value,
      subtitleFadeRange,
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <View style={styles.mobileStack} pointerEvents="none" className={className}>
      <Animated.Text
        className="text-2xl font-bold text-foreground text-center"
        style={titleStyle}
        numberOfLines={1}
      >
        {title}
      </Animated.Text>
      {subtitle ? (
        <Animated.Text
          className="mt-0.5 text-sm text-muted-foreground text-center"
          style={subtitleStyle}
          numberOfLines={1}
        >
          {subtitle}
        </Animated.Text>
      ) : null}
    </View>
  );
}

/** Wide (md+) title — static, always a floating blur pill, never animates. */
export function ScreenTitleWide({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View
      className="flex-row items-center gap-2 self-start rounded-full border border-border px-4 relative overflow-hidden"
      style={{ height: 44 }}
    >
      <AdaptiveView
        style={StyleSheet.absoluteFillObject}
        blurIntensity={80}
        activate={Platform.OS !== "android"}
        className="bg-card"
        glassEffect="regular"
        opacity={1}
      />
      <Text
        className="text-base font-semibold text-foreground"
        numberOfLines={1}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          · {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function BackButtonPill({ backLabel }: { backLabel?: string }) {
  const router = useRouter();
  const foreground = useThemeColor("foreground");
  return (
    <Pressable onPress={() => router.back()} style={styles.backButton}>
      <View
        style={styles.backCircle}
        className="flex-row items-center justify-center rounded-full border border-border relative overflow-hidden"
      >
        <AdaptiveView
          style={StyleSheet.absoluteFillObject}
          blurIntensity={80}
          activate={Platform.OS !== "android"}
          className="bg-card"
          glassEffect="regular"
          opacity={1}
        />
        <IconSymbol name="chevron.left" size={18} color={foreground} />
      </View>
      {backLabel ? (
        <Text style={[styles.backLabel, { color: foreground }]}>
          {backLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mobileStack: { flex: 1, justifyContent: "center" },
  backButton: { gap: 4, flexDirection: "row", alignItems: "center" },
  backCircle: {
    width: 44,
    height: 44,
  },
  backLabel: { fontSize: 16, fontWeight: "500" },
});
