import { router } from "expo-router";
import { SettingsScreen, SettingsSection, SettingsRow } from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { Button } from "@/components/ui/button";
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

  async function handleSignOut() {
    await signOut();
    router.replace("/auth/login" as any);
  }

  return (
    <SettingsScreen config={CONFIG}>
      <SettingsSection>
        <SettingsRow
          label="Add account"
          onPress={() => router.push("/add-profile")}
        />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow label="Name" rightLabel={fullName} />
        <SettingsRow label="Email" rightLabel={email ?? "—"} />
        <SettingsRow label="Username" rightLabel={profile?.user.username ?? "—"} />
      </SettingsSection>

      <Button
        variant="outline"
        onPress={handleSignOut}
        className="mt-2 w-full"
        textClassName="text-danger"
      >
        Sign Out
      </Button>
    </SettingsScreen>
  );
}
