import { Text, StyleSheet, Platform, ScrollView } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { entering, exiting } from "@/components/ui/animate";
import { resolveIcon } from "@/components/shared/resolve-icon";
import type { ScreenActionConfig, ScreenModule } from "@/types/screen-layout";

interface ScreenSearchOverflowPillsProps {
  actions: ScreenActionConfig[];
  module: ScreenModule;
}

/**
 * Mobile only — once search is expanded, the close button occupies the row
 * slot the ellipsis/action button used to be in, so declared `actions` move
 * here as a row of pills floating just above the keyboard (Telegram's
 * "Add tags"/"17 messages" pattern). Not needed on md+, where the search
 * button and every other action coexist directly in the measured row.
 */
export function ScreenSearchOverflowPills({
  actions,
  module,
}: ScreenSearchOverflowPillsProps) {
  const keyboardHeight = useKeyboardHeight();
  const insets = useSafeAreaInsets();
  const iconColor = useThemeColor("foreground");

  if (actions.length === 0 || keyboardHeight === 0) return null;

  return (
    <Animated.View
      entering={entering.fadeInUp}
      exiting={exiting.fadeOutDown}
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: keyboardHeight + 8,
      }}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={{
          gap: 8,
          paddingHorizontal: Math.max(16, insets.left, insets.right),
        }}
      >
        {actions.map((a, i) => (
          <HapticPressable
            key={i}
            onPress={() => a.onPress()}
            className="flex-row items-center gap-1.5 rounded-full border border-border overflow-hidden relative px-4"
            style={{ height: 40 }}
          >
            <AdaptiveView
              style={StyleSheet.absoluteFillObject}
              blurIntensity={80}
              activate={Platform.OS !== "android"}
              className="bg-card"
              glassEffect="regular"
              opacity={1}
            />
            <IconSymbol
              name={resolveIcon(a, module, i) as any}
              size={14}
              color={iconColor}
            />
            <Text className="text-sm font-medium text-foreground">{a.label}</Text>
          </HapticPressable>
        ))}
      </ScrollView>
    </Animated.View>
  );
}
