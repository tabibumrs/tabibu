import { Linking, Text, View } from "react-native";
import { AvatarPicker } from "@/components/ui/files";
import { usePrivilege } from "@/hooks/use-privilege";
import { forms } from "@/lib/forms/runtime";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as MailComposer from "expo-mail-composer";
import {
  SettingsScreen,
  SettingsSection,
  SettingsRow,
} from "@/components/settings";
import { useReferenceStore } from "@/store/reference-store";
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

/** This install's facility identity (name, location, currency) and logo.
 * Read-only unless the viewer holds admin:installation:manage — then the
 * logo is a picker and "Edit facility details" opens admin.installation.
 * Renders nothing until reference-store's fetchAll() resolves, and omits
 * any field not set yet rather than showing a wall of blank rows. */
function FacilitySection() {
  const installation = useReferenceStore((s) => s.installation);
  const canManage = usePrivilege("admin:installation:manage");
  if (!installation) return null;

  const rows: { label: string; value: string }[] = [
    { label: "Facility Name", value: installation.facility_name },
    { label: "KMHFL Code", value: installation.kmhfl_code },
    { label: "County", value: installation.county },
    { label: "Sub-county", value: installation.sub_county },
    { label: "Country", value: installation.country },
    { label: "Currency", value: installation.currency_code },
  ].filter((r): r is { label: string; value: string } => !!r.value);

  if (rows.length === 0 && !canManage) return null;

  return (
    <SettingsSection title="Facility">
      <View className="items-center gap-2 py-4">
        <AvatarPicker
          table="installations"
          id={String(installation.id)}
          kind="logo"
          given={installation.facility_name}
          size={88}
          borderRadius={24}
          editable={canManage}
        />
        {installation.facility_name ? (
          <Text className="text-lg font-semibold text-foreground">{installation.facility_name}</Text>
        ) : null}
      </View>
      {rows.map((r) => (
        <SettingsRow key={r.label} label={r.label} rightLabel={r.value} />
      ))}
      {canManage ? (
        <SettingsRow
          icon="pencil"
          label="Edit facility details"
          onPress={() => forms.open("admin.installation")}
        />
      ) : null}
    </SettingsSection>
  );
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
        <SettingsRow icon="wrench" label="Troubleshooting" onPress={() => {}} />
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
      </SettingsSection>
      <SettingsSection title="App">
        <SettingsRow label="Version" rightLabel={VERSION} />
      </SettingsSection>
      <FacilitySection />
    </SettingsScreen>
  );
}
