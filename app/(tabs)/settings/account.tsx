import { router } from "expo-router";
import { profileSheet } from "@/components/auth/profile-sheet";
import { SettingsScreen, SettingsSection, SettingsRow } from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { Alert } from "@/components/ui/alert";
import { useSessionStore } from "@/store/session-store";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Account",
  showBack: true,
};

export default function AccountScreen() {
  const profiles = useSessionStore((s) => s.profiles);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const signOut = useSessionStore((s) => s.signOut);

  const profile = profiles.find((p) => p.id === activeProfileId);
  const given = profile?.person.given_name;
  const family = profile?.person.family_name;
  const email = profile?.person.email;
  const fullName =
    [given, family].filter(Boolean).join(" ") || profile?.user.username || "—";

  function handleSignOut() {
    Alert.alert("Sign out?", "You'll need to sign in again to use this account.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/auth/login" as any);
        },
      },
    ]);
  }

  return (
    <SettingsScreen config={CONFIG}>
      <SettingsSection>
        <SettingsRow
          label="Add account"
          onPress={() => profileSheet.open({ step: "server" })}
        />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow label="Name" rightLabel={fullName} />
        <SettingsRow label="Email" rightLabel={email ?? "—"} />
        <SettingsRow label="Username" rightLabel={profile?.user.username ?? "—"} />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow
          variant="button"
          label="Sign Out"
          destructive
          onPress={handleSignOut}
        />
      </SettingsSection>
    </SettingsScreen>
  );
}
