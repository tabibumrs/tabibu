import { Linking } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as MailComposer from "expo-mail-composer";
import { SettingsScreen, SettingsSection, SettingsRow } from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "General",
  showBack: true,
};

const VERSION = Constants.expoConfig?.version ?? "1.0.0";
const SUPPORT_EMAIL = "support@tabibu.health";
const SUPPORT_SUBJECT = "Tabibu Support Request";

function buildSupportBody(): string {
  const lines = [
    "",
    "",
    "--- System Information ---",
    `App Version: ${VERSION}`,
    `Device: ${Device.modelName ?? "Unknown"}`,
    `OS: ${Device.osName ?? "Unknown"} ${Device.osVersion ?? ""}`.trim(),
    `Brand: ${Device.brand ?? "Unknown"}`,
  ];
  return lines.join("\n");
}

async function openSupportEmail() {
  const body = buildSupportBody();
  try {
    const available = await MailComposer.isAvailableAsync();
    if (available) {
      await MailComposer.composeAsync({
        recipients: [SUPPORT_EMAIL],
        subject: SUPPORT_SUBJECT,
        body,
      });
      return;
    }
    // Web or device has no mail client configured
    await Linking.openURL(
      `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(SUPPORT_SUBJECT)}&body=${encodeURIComponent(body)}`,
    );
  } catch {
    Linking.openURL(`mailto:${SUPPORT_EMAIL}`);
  }
}

export default function GeneralScreen() {
  return (
    <SettingsScreen config={CONFIG}>
      <SettingsSection title="Support">
        <SettingsRow
          icon="envelope.fill"
          label="Contact Support"
          onPress={openSupportEmail}
        />
        <SettingsRow
          icon="questionmark.circle"
          label="Help Center"
          externalHref="https://tabibu.health/help"
        />
        <SettingsRow
          icon="wrench"
          label="Troubleshooting"
          onPress={() => {}}
        />
      </SettingsSection>

      <SettingsSection title="Legal">
        <SettingsRow
          icon="hand.raised.fill"
          label="Privacy Policy"
          externalHref="https://tabibu.health/privacy"
        />
        <SettingsRow
          icon="doc.text"
          label="Terms of Service"
          externalHref="https://tabibu.health/terms"
        />
        <SettingsRow label="Version" rightLabel={VERSION} />
      </SettingsSection>
    </SettingsScreen>
  );
}
