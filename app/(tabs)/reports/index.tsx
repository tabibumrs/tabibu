import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { EmptyState } from "@/components/ui/empty-state";

const REPORTS_CONFIG: ScreenLayoutConfig = {
  module: "reports",
  title: "Reports",
  summaryCards: [
    {
      id: "total",
      title: "Total Reports",
      value: "340",
      subtitle: "All time",
      change: 0,
    },
    {
      id: "monthly",
      title: "This Month",
      value: "62",
      subtitle: "Generated",
      change: 8,
    },
    {
      id: "weekly",
      title: "This Week",
      value: "17",
      subtitle: "Generated",
      change: -3,
    },
    {
      id: "review",
      title: "Pending Review",
      value: "9",
      subtitle: "Awaiting sign",
      change: 2,
    },
  ],
  tabs: [
    { id: "overview", label: "Overview" },
    { id: "clinical", label: "Clinical" },
    { id: "financial", label: "Financial" },
    { id: "custom", label: "Custom" },
  ],
};

export default function ReportsScreen() {
  return (
    <ScreenLayout config={REPORTS_CONFIG}>
      <EmptyState size="sm">
        <EmptyState.Header>
          <EmptyState.Title>Analytics & Reports</EmptyState.Title>
          <EmptyState.Description>
            Charts, exports, and summaries will appear here.
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    </ScreenLayout>
  );
}
