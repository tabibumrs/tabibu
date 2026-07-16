import { View, Text, Pressable, StyleSheet } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useUIStore } from "@/store/ui-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { UISettings } from "@/types/ui-settings";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Appearance",
  showBack: true,
  backLabel: "Settings",
};

type AccentTheme = UISettings["accentTheme"];
type ColorScheme = UISettings["colorSchemePreference"];

const ACCENTS: { id: AccentTheme; color: string; label: string }[] = [
  { id: "violet", color: "#7C3AED", label: "Violet" },
  { id: "lavender", color: "#A855F7", label: "Lavender" },
  { id: "mint", color: "#10B981", label: "Mint" },
  { id: "sky", color: "#38BDF8", label: "Sky" },
];

const MODES: { id: ColorScheme; label: string; isDark: boolean | null }[] = [
  { id: "system", label: "System", isDark: null },
  { id: "light", label: "Light", isDark: false },
  { id: "dark", label: "Dark", isDark: true },
];

export default function AppearanceScreen() {
  const mutedFgColor = useThemeColor("muted-foreground");
  const borderColor = useThemeColor("border");
  const primaryColor = useThemeColor("primary");
  const fgColor = useThemeColor("foreground");

  const accentTheme = useUIStore((s) => s.accentTheme);
  const colorSchemePreference = useUIStore((s) => s.colorSchemePreference);
  const setAccentTheme = useUIStore((s) => s.setAccentTheme);
  const setColorSchemePreference = useUIStore(
    (s) => s.setColorSchemePreference,
  );

  return (
    <ScreenLayout config={CONFIG}>
      {/* Accent color swatches */}
      <View style={{ marginBottom: 28 }}>
        <Text style={[styles.sectionLabel, { color: mutedFgColor }]}>
          THEME
        </Text>
        <View style={styles.swatchRow}>
          {ACCENTS.map(({ id, color, label }) => {
            const active = accentTheme === id;
            return (
              <Pressable
                key={id}
                onPress={() => setAccentTheme(id)}
                style={styles.swatchItem}
                className="active:opacity-70"
              >
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: color },
                    active && {
                      borderWidth: 3,
                      borderColor: color,
                      shadowColor: color,
                      shadowOpacity: 0.4,
                      shadowRadius: 6,
                      elevation: 4,
                    },
                  ]}
                >
                  {active && (
                    <IconSymbol name="checkmark" size={18} color="#ffffff" />
                  )}
                </View>
                <Text
                  style={[
                    styles.swatchLabel,
                    {
                      color: active ? primaryColor : mutedFgColor,
                      fontWeight: active ? "600" : "400",
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Light / Dark / System mode */}
      <View>
        <Text style={[styles.sectionLabel, { color: mutedFgColor }]}>
          APPEARANCE
        </Text>
        <View style={styles.modeRow}>
          {MODES.map(({ id, label, isDark }) => {
            const active = colorSchemePreference === id;
            const previewBg =
              isDark === null ? undefined : isDark ? "#0A0A0B" : "#F7F7F8";
            const previewBar =
              isDark === null ? undefined : isDark ? "#1a1a2e" : primaryColor;
            const previewLine1 =
              isDark === null ? undefined : isDark ? "#2a2a3e" : "#e5e7eb";
            const previewLine2 =
              isDark === null ? undefined : isDark ? "#1f1f30" : "#f3f4f6";

            return (
              <Pressable
                key={id}
                onPress={() => setColorSchemePreference(id)}
                style={[
                  styles.modeCard,
                  {
                    borderColor: active ? primaryColor : borderColor,
                    borderWidth: active ? 2 : 1,
                  },
                ]}
                className="active:opacity-80"
              >
                {/* Mini mockup */}
                <View
                  style={[
                    styles.mockup,
                    {
                      backgroundColor: isDark === null ? undefined : previewBg,
                      borderColor: borderColor,
                      overflow: "hidden",
                    },
                  ]}
                >
                  {isDark === null ? (
                    // System: split half-and-half
                    <>
                      <View
                        style={[
                          StyleSheet.absoluteFillObject,
                          { left: 0, right: "50%", backgroundColor: "#F7F7F8" },
                        ]}
                      />
                      <View
                        style={[
                          StyleSheet.absoluteFillObject,
                          { left: "50%", backgroundColor: "#0A0A0B" },
                        ]}
                      />
                      <View
                        style={[
                          styles.mockupBar,
                          { backgroundColor: primaryColor, opacity: 0.85 },
                        ]}
                      />
                      <View
                        style={[
                          styles.mockupLine,
                          {
                            backgroundColor: "#aaaaaa",
                            marginTop: 4,
                            marginHorizontal: 6,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.mockupLine,
                          {
                            backgroundColor: "#888888",
                            marginTop: 3,
                            marginHorizontal: 6,
                            width: "60%",
                          },
                        ]}
                      />
                    </>
                  ) : (
                    <>
                      <View
                        style={[
                          styles.mockupBar,
                          { backgroundColor: previewBar },
                        ]}
                      />
                      <View
                        style={[
                          styles.mockupLine,
                          {
                            backgroundColor: previewLine1,
                            marginTop: 4,
                            marginHorizontal: 6,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.mockupLine,
                          {
                            backgroundColor: previewLine2,
                            marginTop: 3,
                            marginHorizontal: 6,
                            width: "60%",
                          },
                        ]}
                      />
                    </>
                  )}
                </View>

                {/* Label + radio */}
                <Text
                  style={[
                    styles.modeLabel,
                    {
                      color: active ? primaryColor : fgColor,
                      fontWeight: active ? "600" : "400",
                    },
                  ]}
                >
                  {label}
                </Text>
                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: active ? primaryColor : mutedFgColor },
                  ]}
                >
                  {active && (
                    <View
                      style={[
                        styles.radioInner,
                        { backgroundColor: primaryColor },
                      ]}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    marginBottom: 12,
    paddingHorizontal: 4,
  },

  // Accent swatches
  swatchRow: { flexDirection: "row", justifyContent: "space-around" },
  swatchItem: { alignItems: "center", gap: 6 },
  swatch: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchLabel: { fontSize: 12 },

  // Mode cards
  modeRow: { flexDirection: "row", gap: 12 },
  modeCard: {
    flex: 1,
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    padding: 10,
    paddingBottom: 12,
  },
  mockup: {
    width: "100%",
    aspectRatio: 0.65,
    borderRadius: 10,
    borderWidth: 1,
  },
  mockupBar: { height: 20, borderRadius: 4, marginTop: 4, marginHorizontal: 4 },
  mockupLine: { height: 8, borderRadius: 4 },
  modeLabel: { fontSize: 13 },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: { width: 8, height: 8, borderRadius: 4 },
});
