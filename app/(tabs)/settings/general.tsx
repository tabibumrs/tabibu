import { View, Text, Pressable, Linking, StyleSheet } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as MailComposer from "expo-mail-composer";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ExternalLink } from "@/components/ui/external-link";
import { useThemeColor } from "@/hooks/use-theme-color";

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
  const mutedFgColor = useThemeColor("muted-foreground");

  return (
    <ScreenLayout config={CONFIG}>
      <SettingsSection title="Support" labelColor={mutedFgColor}>
        <SectionItem
          label="Contact Support"
          onPress={openSupportEmail}
          mutedFgColor={mutedFgColor}
        />
        <SectionItem
          label="Help Center"
          href="https://tabibu.health/help"
          mutedFgColor={mutedFgColor}
        />
        <SectionItem
          label="Troubleshooting"
          onPress={() => {}}
          mutedFgColor={mutedFgColor}
          isLast
        />
      </SettingsSection>

      <SettingsSection title="Legal" labelColor={mutedFgColor}>
        <SectionItem
          label="Privacy Policy"
          href="https://tabibu.health/privacy"
          mutedFgColor={mutedFgColor}
        />
        <SectionItem
          label="Terms of Service"
          href="https://tabibu.health/terms"
          mutedFgColor={mutedFgColor}
        />
        <SectionItem
          label="Version"
          rightLabel={VERSION}
          mutedFgColor={mutedFgColor}
          isLast
          noChevron
        />
      </SettingsSection>
    </ScreenLayout>
  );
}

function SettingsSection({
  title,
  children,
  labelColor,
}: {
  title: string;
  children: React.ReactNode;
  labelColor: string;
}) {
  return (
    <View style={{ marginBottom: 24 }}>
      <Text style={[styles.sectionLabel, { color: labelColor }]}>
        {title.toUpperCase()}
      </Text>
      <View className="bg-card rounded-2xl overflow-hidden border border-border border-continuous">
        {children}
      </View>
    </View>
  );
}

function RowContent({
  label,
  rightLabel,
  mutedFgColor,
  noChevron,
}: {
  label: string;
  rightLabel?: string;
  mutedFgColor: string;
  noChevron?: boolean;
}) {
  return (
    <>
      <Text
        className="flex-1 font-medium text-foreground"
        style={{ fontSize: 16 }}
      >
        {label}
      </Text>
      {rightLabel ? (
        <Text style={{ color: mutedFgColor, fontSize: 15 }}>{rightLabel}</Text>
      ) : !noChevron ? (
        <IconSymbol name="chevron.right" size={16} color={mutedFgColor} />
      ) : null}
    </>
  );
}

function SectionItem({
  label,
  href,
  onPress,
  rightLabel,
  mutedFgColor,
  isLast,
  noChevron,
}: {
  label: string;
  href?: string;
  onPress?: () => void;
  rightLabel?: string;
  mutedFgColor: string;
  isLast?: boolean;
  noChevron?: boolean;
}) {
  const content = (
    <RowContent
      label={label}
      rightLabel={rightLabel}
      mutedFgColor={mutedFgColor}
      noChevron={noChevron}
    />
  );

  return (
    <View>
      {href ? (
        <ExternalLink href={href as any} asChild>
          <Pressable style={styles.row} className="active:opacity-70">
            {content}
          </Pressable>
        </ExternalLink>
      ) : (
        <Pressable
          onPress={onPress}
          style={styles.row}
          className="active:opacity-70"
          disabled={!onPress}
        >
          {content}
        </Pressable>
      )}
      {!isLast && (
        <View className="border-t border-border" style={{ marginLeft: 16 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
});
