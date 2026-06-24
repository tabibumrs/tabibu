import { View } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { QuickActionGrid } from "@/components/dashboard/quick-action-grid";

// Dashboard = quick actions, NO stats (design.md §5.6). Summary cards are
// reserved for the Admin dashboard. No `summaryCards` here, so the hero
// collapses to just the title bar.
const DASHBOARD_CONFIG: ScreenLayoutConfig = {
  module: "dashboard",
  title: "Good morning, Dr. Wilson",
  subtitle: "Here's what you can jump into",
};

export default function HomeScreen() {
  return (
    <ScreenLayout config={DASHBOARD_CONFIG}>
      <View className="gap-2 px-3 pt-2">
        <QuickActionGrid />
      </View>
    </ScreenLayout>
  );
}
