import { Tabs } from "expo-router";
import { SearchModal } from "@/components/search";
import { DraftInboxPill } from "@/components/forms/draft-inbox";
import { FloatingTabBar } from "@/components/ui/floating-tab-bar";
import { SheetHost } from "@/components/sheets/sheet-host";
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
        <Tabs.Screen name="appointments" />
        <Tabs.Screen name="visits" />
        {/* persons/_layout.tsx owns a nested Stack — [id] pushes onto it on
            phones; a wide screen renders both via ScreenLayoutSplitView
            instead, inside persons/index.tsx itself */}
        <Tabs.Screen name="persons" />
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

      <DraftInboxPill />
      <FloatingTabBar />
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
      {/* The tabs' global sheet — bills, forms, profiles opened from any tab.
          Root detail screens pushed over the tabs mount their own. */}
      <SheetHost />
    </>
  );
}
