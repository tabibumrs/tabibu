import {
  SettingsScreen,
  SettingsSection,
  SettingsRow,
} from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useUIStore } from "@/store/ui-store";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Security",
  showBack: true,
};

export default function SecurityScreen() {
  const encryptionEnabled = useUIStore((s) => s.encryptionEnabled);
  const diagnosticsEnabled = useUIStore((s) => s.diagnosticsEnabled);
  const crashReportsEnabled = useUIStore((s) => s.crashReportsEnabled);
  const setEncryptionEnabled = useUIStore((s) => s.setEncryptionEnabled);
  const setDiagnosticsEnabled = useUIStore((s) => s.setDiagnosticsEnabled);
  const setCrashReportsEnabled = useUIStore((s) => s.setCrashReportsEnabled);

  return (
    <SettingsScreen config={CONFIG}>
      <SettingsSection title="App Lock">
        <SettingsRow
          icon="faceid"
          label="Face ID / Biometrics"
          switchValue={false}
          disabled
          onSwitchChange={() => {}}
        />
      </SettingsSection>

      <SettingsSection
        title="Privacy"
        footer="Help improve Tabibu by automatically sending diagnostic and usage data."
      >
        <SettingsRow
          icon="lock.fill"
          label="Encryption"
          switchValue={encryptionEnabled}
          onSwitchChange={setEncryptionEnabled}
        />
        <SettingsRow
          icon="chart.bar.fill"
          label="Send Diagnostics"
          switchValue={diagnosticsEnabled}
          onSwitchChange={setDiagnosticsEnabled}
        />
        <SettingsRow
          icon="exclamationmark.triangle.fill"
          label="Crash Reports"
          switchValue={crashReportsEnabled}
          onSwitchChange={setCrashReportsEnabled}
        />
      </SettingsSection>
    </SettingsScreen>
  );
}
