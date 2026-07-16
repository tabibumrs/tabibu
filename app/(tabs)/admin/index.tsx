import { View } from "react-native";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const CONFIG: ScreenLayoutConfig = {
  module: "admin",
  title: "Administration",
  subtitle: "Users, roles, and system settings",
  summaryCards: [
    {
      id: "users",
      title: "Total Users",
      value: "—",
      subtitle: "Active accounts",
      change: 0,
    },
    {
      id: "roles",
      title: "Roles",
      value: "—",
      subtitle: "Configured",
      change: 0,
    },
    {
      id: "departments",
      title: "Departments",
      value: "—",
      subtitle: "Registered",
      change: 0,
    },
    {
      id: "sessions",
      title: "Active Sessions",
      value: "—",
      subtitle: "Right now",
      change: 0,
    },
  ],
  tabs: [
    { id: "users", label: "Users" },
    { id: "roles", label: "Roles" },
    { id: "departments", label: "Departments" },
    { id: "resources", label: "Resources" },
  ],
};

export default function AdminScreen() {
  return (
    <ScreenLayoutTabs config={CONFIG}>
      <ScreenTabs.Tab name="users">
        <Placeholder label="Users" description="User accounts and access management." />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="roles">
        <Placeholder label="Roles" description="Role definitions and privilege assignments." />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="departments">
        <Placeholder label="Departments" description="Department configuration and staff groupings." />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="resources">
        <Placeholder label="Resources" description="System resources and permission targets." />
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}

function Placeholder({ label, description }: { label: string; description: string }) {
  return (
    <ScreenLayoutScrollView>
      <View className="gap-2 pt-2">
        <ThemedText type="subtitle">{label}</ThemedText>
        <ThemedText type="default" style={{ color: "#6b7280" }}>
          {description}
        </ThemedText>
      </View>
    </ScreenLayoutScrollView>
  );
}
