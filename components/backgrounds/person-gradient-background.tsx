/**
 * Full-screen backdrops for the person detail screen, painted behind the
 * whole screen (header + content) per the iOS Contacts poster. Both plug
 * into `ScreenLayoutConfig.background` (see person-detail-content.tsx) and
 * are always dark — the screen's content renders under the dark theme.
 */
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useDeepGradientColors } from "@/components/ui/avatar/avatar-gradient";

/** No photo: a deep vertical gradient from the theme's primary hue. */
export function PersonGradientBackground() {
  const colors = useDeepGradientColors();
  return (
    <LinearGradient
      colors={colors}
      locations={[0, 0.45, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}

/** With a photo: the photo itself, heavily blurred, under a scrim that
 * deepens into the same bottom stop the gradient ends on — so the cards
 * below the header always sit on the same near-black. */
export function PersonPhotoBackground({ uri }: { uri: string }) {
  const [, , bottom] = useDeepGradientColors();
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image
        source={{ uri }}
        contentFit="cover"
        blurRadius={40}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.25)", "rgba(0,0,0,0.55)", bottom]}
        locations={[0, 0.4, 0.75]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
