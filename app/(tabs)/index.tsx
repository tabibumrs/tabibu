import { View } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { QuickActionGrid } from "@/components/dashboard/quick-action-grid";
import { useSessionStore } from "@/store/session-store";

export default function HomeScreen() {
  const givenName = useSessionStore((s) => {
    const profile = s.profiles.find((p) => p.id === s.activeProfileId);
    return profile?.person?.given_name ?? "User";
  });

  // Dashboard = quick actions, NO stats (design.md §5.6).
  const config: ScreenLayoutConfig = {
    module: "dashboard",
    title: `Welcome back, ${givenName}!`,
    subtitle: "Here's what you can jump into",
  };

  return (
    <ScreenLayout config={config}>
      <View className="gap-2 pt-2">
        <QuickActionGrid />
      </View>
    </ScreenLayout>
  );
}
