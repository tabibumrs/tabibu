import { View, Text, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useSessionStore } from "@/store/session-store";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Account",
  showBack: true,
  backLabel: "Settings",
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
    <ScreenLayout config={CONFIG}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <Avatar given={given} family={family} size={80} />
        <Pressable className="active:opacity-60">
          <Text className="text-sm font-medium text-primary mt-2">
            Edit Photo
          </Text>
        </Pressable>
      </View>

      {/* Info */}
      <View className="bg-card rounded-lg overflow-hidden border border-border mb-6">
        <View style={styles.infoRow}>
          <Text className="text-foreground font-medium">Name</Text>
          <Text className="text-muted-foreground" numberOfLines={1}>
            {fullName}
          </Text>
        </View>
        <View className="border-t border-border" style={{ marginLeft: 16 }} />
        <View style={styles.infoRow}>
          <Text className="text-foreground font-medium">Email</Text>
          <Text className="text-muted-foreground" numberOfLines={1}>
            {email ?? "—"}
          </Text>
        </View>
        <View className="border-t border-border" style={{ marginLeft: 16 }} />
        <View style={styles.infoRow}>
          <Text className="text-foreground font-medium">Username</Text>
          <Text className="text-muted-foreground" numberOfLines={1}>
            {profile?.user.username ?? "—"}
          </Text>
        </View>
      </View>

      {/* Sign out */}
      <Button variant="outline" onPress={handleSignOut} className="w-full">
        Sign Out
      </Button>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  avatarSection: { alignItems: "center", marginBottom: 28 },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
});
