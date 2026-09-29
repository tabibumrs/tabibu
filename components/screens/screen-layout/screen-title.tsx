import { View, Text, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Glass } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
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
}: {
  title: string;
  subtitle?: string;
  collapse: SharedValue<number>;
  collapseRange: [number, number];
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
    <View style={styles.mobileStack} pointerEvents="none">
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
    <Glass
      radius={22}
      fallbackClassName="bg-card border border-border"
      className="flex-row items-center gap-2 self-start px-4"
      style={{ height: 44 }}
    >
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
    </Glass>
  );
}

export function BackButtonPill({ backLabel }: { backLabel?: string }) {
  const router = useRouter();
  const foreground = useThemeColor("foreground");
  return (
    <HapticPressable
      glass
      interactive
      onPress={() => router.back()}
      style={[styles.backButton, backLabel ? { paddingHorizontal: 8 } : {}]}
      radius={22}
    >
      <IconSymbol name="chevron.left" size={18} color={foreground} />
      {backLabel ? (
        <Text style={[styles.backLabel, { color: foreground }]}>
          {backLabel}
        </Text>
      ) : null}
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  mobileStack: { flex: 1, justifyContent: "center" },
  backButton: {
    gap: 4,
    height: 44,
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
  backLabel: { fontSize: 16, fontWeight: "500" },
});
