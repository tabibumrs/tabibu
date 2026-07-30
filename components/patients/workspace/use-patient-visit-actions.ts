import { useQueueStore } from "@/store/queue-store";

/**
 * Shared visit-state + toggle logic — consumed by both the patient detail
 * screen (to build its header actions) and PatientWorkspace (to drive the
 * "Move in queue" modal), so the two don't duplicate the same store lookups.
 *
 * `hasActiveVisit`/`toggleVisit` are disabled stubs for now — there's no
 * real backend visit-status source yet (the old `startVisit`/`endVisit`
 * mock-only actions were removed alongside `PatientMeta`). Keeping this
 * hook's return shape unchanged means the header action still renders, it
 * just doesn't do anything until a real visit-status endpoint exists.
 */
export function usePatientVisitActions(patientId: string) {
  const activeEntry = useQueueStore((s) =>
    s.queue.find((e) => e.patientId === patientId && e.stage !== "completed"),
  );
  const hasActiveVisit = false;

  function toggleVisit() {
    // No-op — see doc comment above.
  }

  return { hasActiveVisit, activeEntry, toggleVisit };
}
