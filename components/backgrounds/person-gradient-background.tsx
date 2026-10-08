/**
 * Full-screen theme-derived gradient backdrop for the persons detail screen
 * — the same recipe the "people" avatar variant itself uses (shifted
 * stops), painted behind the whole screen (header + content) instead of
 * just the header strip, per the iOS Contacts reference. Plugs into
 * `ScreenLayoutConfig.background` (see person-detail-content.tsx).
 */
import { StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAvatarGradientColors } from "@/components/ui/avatar/avatar-gradient";

export function PersonGradientBackground() {
  const [start, end] = useAvatarGradientColors(true);
  return (
    <LinearGradient
      colors={[start, end]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}
