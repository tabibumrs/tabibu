import { useState } from "react";
import { Tabs } from "expo-router";
import { SearchModal } from "@/components/search";
import { FloatingTabBar } from "@/components/ui/floating-tab-bar";

export default function TabLayout() {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="patients" />
        <Tabs.Screen name="triage" />
        <Tabs.Screen name="clinical-operations" />
        <Tabs.Screen name="pharmacy" />
        <Tabs.Screen name="laboratory" />
        <Tabs.Screen name="reports" />
        <Tabs.Screen name="settings" />
        {/* Routes that exist but are not tab entries */}
        <Tabs.Screen name="search" options={{ href: null }} />
        <Tabs.Screen name="explore" options={{ href: null }} />
      </Tabs>

      <FloatingTabBar onSearchPress={() => setSearchOpen(true)} />
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
