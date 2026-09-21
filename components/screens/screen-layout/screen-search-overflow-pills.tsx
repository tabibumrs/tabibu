import { Text, ScrollView } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Glass } from "@/components/ui/glass";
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
          <Glass
            key={i}
            interactive
            radius={20}
            fallbackClassName="bg-card border border-border"
            className="px-4"
            style={{ height: 40 }}
          >
            <HapticPressable
              onPress={() => a.onPress()}
              style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <IconSymbol
                name={resolveIcon(a, module, i) as any}
                size={14}
                color={iconColor}
              />
              <Text className="text-sm font-medium text-foreground">{a.label}</Text>
            </HapticPressable>
          </Glass>
        ))}
      </ScrollView>
    </Animated.View>
  );
}
