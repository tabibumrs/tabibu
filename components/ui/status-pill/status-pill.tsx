import React from "react";
import { View, Text } from "react-native";
import { cn } from "@/lib/utils";

/**
 * One pill for every clinical status in the app (docs/design.md, Colour).
 *
 * Feed it a raw enum value from the schema (triage_priority, order_status,
 * payment_status, obs_interpretation, encounter/visit status, …) and it renders
 * the correct meaning-bound token + dot + label. Status colour is decided HERE,
 * once — never inline per screen.
 */
export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

// Literal class pairs so the Tailwind/uniwind compiler can see every utility.
const TONE_CLASS: Record<StatusTone, { pill: string; text: string; dot: string }> = {
  success: { pill: "bg-success-soft", text: "text-success", dot: "bg-success" },
  warning: { pill: "bg-warning-soft", text: "text-warning", dot: "bg-warning" },
  danger: { pill: "bg-danger-soft", text: "text-danger", dot: "bg-danger" },
  info: { pill: "bg-info-soft", text: "text-info", dot: "bg-info" },
  neutral: { pill: "bg-neutral-soft", text: "text-neutral", dot: "bg-neutral" },
};

/** Maps known schema enum values → tone. Unknown values fall back to neutral. */
const STATUS_TONE: Record<string, StatusTone> = {
  // triage_priority_enum
  emergency: "danger",
  urgent: "warning",
  not_urgent: "success",
  // order_status_enum
  ordered: "neutral",
  pending_payment: "warning",
  in_progress: "info",
  completed: "success",
  cancelled: "neutral",
  // payment_status_enum
  unpaid: "danger",
  partial: "warning",
  paid: "success",
  waived: "neutral",
  // obs_interpretation_enum
  normal: "success",
  low: "warning",
  high: "warning",
  critical: "danger",
  abnormal: "warning",
  // visit / encounter / patient lifecycle
  active: "success",
  ongoing: "info",
  open: "info",
  closed: "neutral",
  inactive: "neutral",
  new: "neutral",
  incomplete: "danger",
  draft: "neutral",
  // appointment_status_enum
  scheduled: "info",
  rescheduled: "warning",
  // extension status_enum
  running: "success",
  stopped: "neutral",
  error: "danger",
  updating: "info",
  installing: "info",
};

/** Title-cases an enum value: "in_progress" → "In Progress". */
function humanize(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export interface StatusPillProps {
  /** Raw enum/status value. */
  status: string;
  /** Override the derived tone if needed. */
  tone?: StatusTone;
  /** Override the displayed text (defaults to a humanized status). */
  label?: string;
  /** "sm" = tighter pill for dense rows (queues, tables). @default "md" */
  size?: "sm" | "md";
  className?: string;
}

export function StatusPill({ status, tone, label, size = "md", className }: StatusPillProps) {
  const resolved: StatusTone = tone ?? STATUS_TONE[status?.toLowerCase()] ?? "neutral";
  const t = TONE_CLASS[resolved];
  const sm = size === "sm";

  return (
    <View
      className={cn(
        "flex-row items-center self-start rounded-full",
        sm ? "gap-1 px-2 py-0.5" : "gap-1.5 px-2.5 py-1",
        t.pill,
        className,
      )}
      accessibilityRole="text"
    >
      <View className={cn("rounded-full", sm ? "h-1 w-1" : "h-1.5 w-1.5", t.dot)} />
      <Text className={cn("font-semibold", sm ? "text-[11px]" : "text-xs", t.text)}>
        {label ?? humanize(status)}
      </Text>
    </View>
  );
}
