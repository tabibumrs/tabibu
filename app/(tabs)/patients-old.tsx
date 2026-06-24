import { Text } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const PATIENTS_CONFIG: ScreenLayoutConfig = {
  module: "patients",
  title: "Patients",
  action: { label: "New Patient", onPress: () => {} },
  topBarRight: { type: "calendar" },
  summaryCards: [
    {
      id: "total",
      title: "Total Patients",
      value: "1,234",
      subtitle: "All time",
      change: 10,
    },
    {
      id: "today",
      title: "Today",
      value: "42",
      subtitle: "Admissions",
      change: -3,
    },
    {
      id: "critical",
      title: "Critical",
      value: "7",
      subtitle: "ICU",
      change: 0,
    },
    {
      id: "discharged",
      title: "Discharged",
      value: "28",
      subtitle: "This week",
      change: 15,
    },
  ],
  tabs: [
    { id: "all", label: "All" },
    { id: "inpatient", label: "Inpatient" },
    { id: "outpatient", label: "Outpatient" },
    { id: "emergency", label: "Emergency" },
  ],
};

export default function PatientsScreen() {
  return (
    <ScreenLayout config={PATIENTS_CONFIG}>
      <Text className="text-muted-foreground text-sm">
        Patient list coming soon.
      </Text>
    </ScreenLayout>
  );
}
