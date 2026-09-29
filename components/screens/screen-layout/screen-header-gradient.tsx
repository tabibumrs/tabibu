import { View, Platform, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import MaskedView from "@react-native-masked-view/masked-view";
import { BlurView } from "expo-blur";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useThemeColor } from "@/hooks/use-theme-color";

export interface ScreenHeaderGradientProps {
  /** Fades to this color instead of the global theme background — pass
   * `ScreenLayoutConfig.backgroundColor` through so the gradient matches a
   * screen with a custom backdrop instead of leaving a visible seam. */
  backgroundColor?: string;
}

export function ScreenHeaderGradient({
  backgroundColor: backgroundColorProp,
}: ScreenHeaderGradientProps) {
  const scheme = useColorScheme();
  const themeBackground = useThemeColor("background");
  const backgroundColor = backgroundColorProp ?? themeBackground;
  const isDark = scheme === "dark";
  const IsAndroid = Platform.OS === "android";
  // Always plain BlurView here, never Glass/GlassView — real Liquid Glass's
  // native compositing doesn't render correctly under this MaskedView fade
  // mask, so this is deliberately the one surface in the app that never
  // reaches for the real material even where it's available.
  const activate = !IsAndroid && !isDark;

  const fadeMask = (
    <LinearGradient
      colors={[backgroundColor, backgroundColor, "transparent"]}
      locations={[0, 0.7, 1]}
      style={StyleSheet.absoluteFill}
    />
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Platform.OS === "android" ? (
        <LinearGradient
          colors={[backgroundColor, backgroundColor, "transparent"]}
          locations={[0, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={fadeMask}
        >
          {activate ? (
            <BlurView
              style={StyleSheet.absoluteFill}
              intensity={100}
              tint={isDark ? "dark" : "light"}
            />
          ) : (
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor }]}
            />
          )}
        </MaskedView>
      )}
    </View>
  );
}
