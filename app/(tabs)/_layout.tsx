import { Tabs } from "expo-router";
import { SearchModal } from "@/components/search";
import { DraftInboxPill } from "@/components/forms/draft-inbox";
import { FloatingTabBar } from "@/components/ui/floating-tab-bar";
import { useUIStore } from "@/store/ui-store";

export default function TabLayout() {
  const searchOpen = useUIStore((s) => s.searchOpen);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);

  return (
    <>
      <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
        {/* Core clinical workflow */}
        <Tabs.Screen name="index" />
        {/* patients/_layout.tsx owns a nested Stack — [id] and register push onto it */}
        <Tabs.Screen name="patients" />
        <Tabs.Screen name="triage" />
        <Tabs.Screen name="visits" />
        <Tabs.Screen name="clinical" />
        <Tabs.Screen name="orders" />

        {/* Diagnostics */}
        <Tabs.Screen name="pharmacy" />
        <Tabs.Screen name="laboratory" />

        {/* Insights */}
        <Tabs.Screen name="billing" />
        <Tabs.Screen name="reports" />

        {/* System */}
        <Tabs.Screen name="inventory" />
        <Tabs.Screen name="notifications" />
        <Tabs.Screen name="admin" />
        <Tabs.Screen name="extensions" />
        <Tabs.Screen name="settings" />

        <Tabs.Screen name="forms" />
        {/* Routes that exist but are not tab entries */}
        <Tabs.Screen name="search" options={{ href: null }} />
      </Tabs>

      {/* DraftInboxPill before FloatingTabBar — render order is stacking
          order in this codebase (no Portal/zIndex), and the tab bar's own
          expanded overflow menu can grow up into the same space the pill
          occupies, so the tab bar needs to win that overlap. */}
      <DraftInboxPill />
      <FloatingTabBar />
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
