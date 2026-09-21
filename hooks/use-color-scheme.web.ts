import { useEffect, useState } from "react";
import { useColorScheme as useRNColorScheme } from "react-native";
import { useUIStore } from "@/store/ui-store";

/**
 * Needs re-hydration on web for static rendering. Also: Uniwind.setTheme()
 * skips Appearance.setColorScheme() on web, so react-native-web's
 * useColorScheme() only ever reflects the OS's prefers-color-scheme —
 * without resolving the store's explicit preference here too, picking
 * "Light" against a dark OS would leave native `style=`-driven surfaces
 * still dark while className-driven ones go light correctly.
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
