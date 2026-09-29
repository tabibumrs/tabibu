import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { EmptyState } from "@/components/ui/empty-state";

const CONFIG: ScreenLayoutConfig = {
  module: "pharmacy",
  title: "Pharmacy",
  subtitle: "Dispensing queue",
  tabs: [
    { id: "queue", label: "Queue" },
    { id: "dispensed", label: "Dispensed" },
    { id: "returns", label: "Returns" },
  ],
};

/** Every tab here is a placeholder — this screen previously read from the
 * mock orders-store (retired now that orders has a real backend, see
 * store/orders-store.ts). Wiring the Queue tab to real data (fetching this
 * department's drug orders independently via `listOrders({department_id,
 * hasDrugOrder: true, ...})`) is future, secondary work, not this phase. */
export default function PharmacyScreen() {
  return (
    <ScreenLayoutTabs config={CONFIG}>
      <ScreenTabs.Tab name="queue">
        <Placeholder
          label="Dispensing queue"
          description="Drug orders awaiting dispensing will appear here."
        />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="dispensed">
        <Placeholder
          label="Dispensed orders"
          description="Completed dispensing history will appear here."
        />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="returns">
        <Placeholder
          label="Returns"
          description="Drug return records will appear here."
        />
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}

function Placeholder({ label, description }: { label: string; description: string }) {
  return (
    <ScreenLayoutScrollView>
      <EmptyState variant="card" size="sm" className="mt-2">
        <EmptyState.Header>
          <EmptyState.Title>{label}</EmptyState.Title>
          <EmptyState.Description>{description}</EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    </ScreenLayoutScrollView>
  );
}
