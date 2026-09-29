import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { EmptyState } from "@/components/ui/empty-state";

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
          <EmptyState size="sm">
            <EmptyState.Header>
              <EmptyState.Title>All caught up</EmptyState.Title>
              <EmptyState.Description>No notifications yet.</EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="unread">
        <ScreenLayoutScrollView>
          <EmptyState size="sm">
            <EmptyState.Header>
              <EmptyState.Title>No unread notifications</EmptyState.Title>
              <EmptyState.Description>You&apos;re all caught up.</EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}
