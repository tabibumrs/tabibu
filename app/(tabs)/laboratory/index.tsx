import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { EmptyState } from "@/components/ui/empty-state";

const CONFIG: ScreenLayoutConfig = {
  module: "laboratory",
  title: "Laboratory",
  subtitle: "Test worklist",
};

/** Placeholder — this screen previously read from the mock orders-store
 * (retired now that orders has a real backend, see store/orders-store.ts).
 * Wiring this to real data (fetching this department's lab orders
 * independently via `listOrders({department_id, ...})`) is future,
 * secondary work, not this phase — same "coming soon" treatment
 * app/(tabs)/inventory/index.tsx already uses. */
export default function LaboratoryScreen() {
  return (
    <ScreenLayout config={CONFIG}>
      <EmptyState variant="card" size="sm" className="mt-2">
        <EmptyState.Header>
          <EmptyState.Title>Laboratory worklist</EmptyState.Title>
          <EmptyState.Description>
            Lab orders for this department will appear here.
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    </ScreenLayout>
  );
}
