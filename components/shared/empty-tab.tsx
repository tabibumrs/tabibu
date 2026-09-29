import { EmptyState } from "@/components/ui/empty-state";

/** Generic "no real backend module yet for this tab" state — an honest
 * empty state, not fabricated data. Reusable across any detail screen with
 * tabs that don't have real data behind them yet. */
export function EmptyTab({ label }: { label: string }) {
  return (
    <EmptyState variant="card" size="sm">
      <EmptyState.Header>
        <EmptyState.Title>{label}</EmptyState.Title>
        <EmptyState.Description>No records yet.</EmptyState.Description>
      </EmptyState.Header>
    </EmptyState>
  );
}
