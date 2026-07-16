import { View, Text } from "react-native";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const CONFIG: ScreenLayoutConfig = {
  module: "notifications",
  title: "Notifications",
  subtitle: "Alerts and updates",
  tabs: [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
  ],
};

export default function NotificationsScreen() {
  return (
    <ScreenLayoutTabs config={CONFIG}>
      <ScreenTabs.Tab name="all">
        <ScreenLayoutScrollView>
          <View className="items-center px-4 py-16">
            <Text className="text-sm font-medium text-foreground">All caught up</Text>
            <Text className="mt-1 text-sm text-muted-foreground">No notifications yet.</Text>
          </View>
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="unread">
        <ScreenLayoutScrollView>
          <View className="items-center px-4 py-16">
            <Text className="text-sm font-medium text-foreground">No unread notifications</Text>
            <Text className="mt-1 text-sm text-muted-foreground">You're all caught up.</Text>
          </View>
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}
