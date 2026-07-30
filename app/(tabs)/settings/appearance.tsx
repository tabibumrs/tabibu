import { Text, View } from "react-native";
import { SettingsScreen, AccentSwatchRow, ThemePreviewCard } from "@/components/settings";
import type { AccentOption } from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useUIStore } from "@/store/ui-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { UISettings } from "@/types/ui-settings";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Appearance",
  showBack: true,
};

const ACCENTS: AccentOption[] = [
  { id: "violet", color: "#7C3AED", label: "Violet" },
  { id: "lavender", color: "#A855F7", label: "Lavender" },
  { id: "mint", color: "#10B981", label: "Mint" },
  { id: "sky", color: "#38BDF8", label: "Sky" },
];

const MODES: { id: UISettings["colorSchemePreference"]; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export default function AppearanceScreen() {
  const mutedFgColor = useThemeColor("muted-foreground");

  const accentTheme = useUIStore((s) => s.accentTheme);
  const colorSchemePreference = useUIStore((s) => s.colorSchemePreference);
  const setAccentTheme = useUIStore((s) => s.setAccentTheme);
  const setColorSchemePreference = useUIStore(
    (s) => s.setColorSchemePreference,
  );

  return (
    <SettingsScreen config={CONFIG}>
      <View className="mb-7">
        <Text
          className="mb-3 px-4 text-xs font-semibold uppercase tracking-wider"
          style={{ color: mutedFgColor }}
        >
          Theme Color
        </Text>
        <AccentSwatchRow
          options={ACCENTS}
          value={accentTheme}
          onChange={setAccentTheme}
        />
      </View>

      <View>
        <Text
          className="mb-3 px-4 text-xs font-semibold uppercase tracking-wider"
          style={{ color: mutedFgColor }}
        >
          Appearance
        </Text>
        <View className="flex-row gap-3">
          {MODES.map(({ id, label }) => (
            <ThemePreviewCard
              key={id}
              mode={id}
              label={label}
              active={colorSchemePreference === id}
              onPress={() => setColorSchemePreference(id)}
            />
          ))}
        </View>
      </View>
    </SettingsScreen>
  );
}
