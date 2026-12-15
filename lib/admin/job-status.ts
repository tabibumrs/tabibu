import type { StatusTone } from "@/components/ui/status-pill";
import type { JobStatus } from "@/types/admin";

/**
 * How each `job_status` (from /v1/enums) reads on screen — one place for
 * the pill colour, label and icon, used by the job rows and the status
 * filter chips alike. Deliberately not StatusPill's shared table: there
 * `running`/`stopped` are extension states (running = healthy), whereas a
 * running job is just busy and a stopped one needs attention.
 */
export const JOB_STATUS: Record<
  JobStatus,
  { tone: StatusTone; label: string; icon: string }
> = {
  idle: { tone: "neutral", label: "Idle", icon: "clock" },
  running: { tone: "info", label: "Running", icon: "arrow.triangle.2.circlepath" },
  failed: { tone: "danger", label: "Failed", icon: "exclamationmark.triangle.fill" },
  stopped: { tone: "warning", label: "Stopped", icon: "xmark.octagon.fill" },
};

/** Falls back to idle for a status a newer server might send. */
export function jobStatusMeta(status: string) {
  return JOB_STATUS[status as JobStatus] ?? JOB_STATUS.idle;
}
