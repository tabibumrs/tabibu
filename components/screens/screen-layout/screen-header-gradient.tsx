import { View, Platform, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import MaskedView from "@react-native-masked-view/masked-view";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useThemeColor } from "@/hooks/use-theme-color";

export function ScreenHeaderGradient() {
  const scheme = useColorScheme();
  const backgroundColor = useThemeColor("background");
  const isDark = scheme === "dark";
  const IsAndroid = Platform.OS === "android";

  const fadeMask = (
    <LinearGradient
      colors={[backgroundColor, backgroundColor, "transparent"]}
      locations={[0, 0.7, 1]}
      style={StyleSheet.absoluteFillObject}
    />
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {Platform.OS === "android" ? (
        <LinearGradient
          colors={[backgroundColor, backgroundColor, "transparent"]}
          locations={[0, 0.7, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <MaskedView
          style={StyleSheet.absoluteFillObject}
          maskElement={fadeMask}
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={100}
            activate={!IsAndroid && !isDark}
            className="bg-background"
            disableGlassEffect={true}
            opacity={1}
          />
        </MaskedView>
      )}
    </View>
  );
}
