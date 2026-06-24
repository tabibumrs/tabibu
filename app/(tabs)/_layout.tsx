import { Tabs } from "expo-router";
import { SearchModal } from "@/components/search";
import { FloatingTabBar } from "@/components/ui/floating-tab-bar";
import { useSearchStore } from "@/store/search-store";

export default function TabLayout() {
  const searchOpen = useSearchStore((s) => s.open);
  const setSearchOpen = useSearchStore((s) => s.setOpen);

  return (
    <>
      <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="patients/index" />
        <Tabs.Screen name="patients/[id]" options={{ href: null }} />
        <Tabs.Screen name="triage" />
        <Tabs.Screen name="clinical-operations" />
        <Tabs.Screen name="pharmacy" />
        <Tabs.Screen name="laboratory" />
        <Tabs.Screen name="reports" />
        <Tabs.Screen name="settings" />
        {/* Routes that exist but are not tab entries */}
        <Tabs.Screen name="search" options={{ href: null }} />
      </Tabs>

      <FloatingTabBar />
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
