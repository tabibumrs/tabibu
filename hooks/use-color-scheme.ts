import { useColorScheme as useRNColorScheme } from "react-native";

// RN's own ColorSchemeName also includes "unspecified" (Android, when the OS
// hasn't resolved a scheme yet) — fold that into "light" here so every
// consumer can keep treating this as a plain light/dark toggle.
export function useColorScheme(): "light" | "dark" {
  return useRNColorScheme() === "dark" ? "dark" : "light";
}
