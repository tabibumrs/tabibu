import { Text } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const DASHBOARD_CONFIG: ScreenLayoutConfig = {
  module: "dashboard",
  title: "Dashboard",
  action: { label: "New Appointment", onPress: () => {} },
  topBarRight: { type: "calendar" },
  summaryCards: [
    {
      id: "appointments",
      title: "Appointments",
      value: "1,234",
      subtitle: "All time",
      change: 10,
    },
    {
      id: "total_patients",
      title: "Total Patients",
      value: "422",
      subtitle: "Today",
      change: -3,
    },
    {
      id: "doctors",
      title: "Doctors on Duty",
      value: "12",
      subtitle: "Today",
      change: 2,
    },
    {
      id: "surgeries",
      title: "Surgeries",
      value: "12",
      subtitle: "Today",
      change: 2,
    },
  ],
};

export default function HomeScreen() {
  return (
    <ScreenLayout config={DASHBOARD_CONFIG}>
      <Text className="text-muted-foreground text-sm">
        Graphs, charts, and tables will appear here.
      </Text>
    </ScreenLayout>
  );
}
