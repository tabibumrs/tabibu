import { Text, View } from "react-native";
import {
  SettingsScreen,
  AccentSwatchRow,
  ThemePreviewCard,
  SettingsSection,
  SettingsRow,
} from "@/components/settings";
import type { AccentOption } from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useUIStore } from "@/store/ui-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { UISettings } from "@/types/ui-settings";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Appearance",
  showBack: true,
  // iOS 26+ pilot — the bar's back button and title morph from Settings.
  nativeChrome: true,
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

  /**
   * Wipes every persisted UI preference for the active profile — rail
   * position/pin, starred modules, theme, accent, diagnostics/crash/
   * encryption toggles — back to app defaults, in memory and in storage,
   * immediately. Confirmed first: this is the kind of action a mis-tap
   * shouldn't be able to trigger, since there's no undo once storage is
   * overwritten. Directly reachable at any time — not just something that
   * happens to fix itself when a stale/incompatible persisted value is
   * silently dropped elsewhere (see store/ui-store.ts's own
   * `sanitizeRailPosition`, added alongside this).
   */
  function confirmResetSettings() {
    Alert.alert(
      "Reset Default?",
      "This resets your rail position, pinned sidebar, starred modules, theme, and accent colour back to their defaults.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: () => {
            useUIStore.getState().resetSettings();
            toast("Settings reset to default");
          },
        },
      ],
    );
  }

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

      <View className="mb-7">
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
      <SettingsSection title="Advanced">
        <SettingsRow
          variant="button"
          label="Reset Default"
          destructive
          onPress={confirmResetSettings}
        />
      </SettingsSection>
    </SettingsScreen>
  );
}
