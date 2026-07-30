import { Tabs } from "expo-router";
import { SearchModal } from "@/components/search";
import { FloatingTabBar } from "@/components/ui/floating-tab-bar";
import { TabNavBridge } from "@/components/ui/floating-tab-bar/tab-nav-bridge";
import { useUIStore } from "@/store/ui-store";

export default function TabLayout() {
  const searchOpen = useUIStore((s) => s.searchOpen);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);

  return (
    <>
      {/* Renders nothing — it exists to hand the tabs navigator's own
          `navigation` to FloatingTabBar, which lives outside this navigator.
          See tab-nav-bridge.tsx. */}
      <Tabs
        tabBar={(props) => <TabNavBridge {...props} />}
        screenOptions={{ headerShown: false }}
      >
        {/* Core clinical workflow */}
        <Tabs.Screen name="index" />
        {/* patients/_layout.tsx owns a nested Stack — [id] and register push onto it */}
        <Tabs.Screen name="patients" />
        <Tabs.Screen name="triage" />
        <Tabs.Screen name="visits" options={{ href: null }} />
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

        {/* Routes that exist but are not tab entries */}
        <Tabs.Screen name="search" options={{ href: null }} />
      </Tabs>

      <FloatingTabBar />
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
