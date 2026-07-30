import { useEffect, useState } from "react";
import { useColorScheme as useRNColorScheme } from "react-native";
import { useUIStore } from "@/store/ui-store";

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 *
 * app/_layout.tsx's Uniwind.setTheme() calls Appearance.setColorScheme() on
 * native, which globally overrides what react-native's own useColorScheme()
 * returns — so every native-styled component already reflects the user's
 * in-app override there, not just the OS scheme. On web that call is a no-op
 * (uniwind explicitly skips it for Platform.OS === 'web'), so
 * react-native-web's useColorScheme() only ever reflects the browser's
 * prefers-color-scheme media query. Without resolving the store's explicit
 * preference here too, a user picking "Light" while their OS is in dark mode
 * gets correctly-light CSS/className-styled surfaces (driven by
 * Uniwind.setTheme's CSS-variable side) but still-dark native `style=` driven
 * ones, since those call this hook directly.
 */
export function useColorScheme() {
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const colorScheme = useRNColorScheme();
  const preference = useUIStore((s) => s.colorSchemePreference);

  if (!hasHydrated) {
    return "light";
  }

  return preference === "system" ? colorScheme : preference;
}
