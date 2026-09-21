import { BottomTabBarButtonProps } from "expo-router/js-tabs";
import type { Ref } from "react";
import { Pressable, type View } from "react-native";

// Currently unused — the app navigates via components/ui/floating-tab-bar
// instead of the stock tab bar this renders for. No haptic fire here by
// default: switching tabs is a low-stakes, high-frequency navigation, not a
// consequential action — see haptic-pressable.tsx's own hapticsDisabled doc.
export function HapticTab({ ref, ...props }: BottomTabBarButtonProps) {
  return <Pressable ref={ref as Ref<View>} {...props} />;
}
