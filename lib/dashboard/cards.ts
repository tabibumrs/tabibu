import { formatCompact, formatMinutes } from "@/lib/format";
import type { DashboardData, DashboardMetric } from "@/types/dashboard";
import type { SummaryCardConfig } from "@/types/screen-layout";

/** How many headline cards the dashboard shows — one row of four on wide
 * screens, a 2×2 grid on phones. */
const MAX_CARDS = 4;

function card(
  id: string,
  title: string,
  metric: DashboardMetric,
  extra: Partial<SummaryCardConfig>,
): SummaryCardConfig {
  return {
    id,
    title,
    value: formatCompact(metric.value),
    change: metric.change,
    chart:
      metric.series && metric.series.some((v) => v > 0)
        ? { type: "bar", data: metric.series }
        : undefined,
    ...extra,
  };
}

/**
 * Turns whichever GET /dashboard sections the caller's role received into
 * the screen's summary cards, most relevant first. A section the role can't
 * see is simply absent, so a cashier's cards are money, a nurse's the queue
 * and visits, an administrator's a mix — no per-role code here.
 */
export function dashboardCards(
  d: DashboardData | undefined,
  currency?: string,
  privileges: readonly string[] = [],
  isSuperAdmin = false,
): SummaryCardConfig[] {
  if (!d) return [];
  const range = d.range.name === "month" ? "Last 30 days" : "Last 7 days";
  const out: SummaryCardConfig[] = [];

  if (d.queue) {
    out.push(
      card("queue", "In queue", d.queue.waiting, {
        icon: "person.3.fill",
        iconColor: "warning",
        invertChange: true,
        subtitle: d.queue.waiting.value
          ? `Longest ${formatMinutes(d.queue.longest_wait_mins)}`
          : "No one waiting",
      }),
    );
  }
  if (d.appointments) {
    out.push(
      card("appointments", "Appointments today", d.appointments.today, {
        icon: "calendar",
        iconColor: "primary",
        subtitle: `${d.appointments.upcoming.value} in the next week`,
      }),
    );
  }
  if (d.visits) {
    out.push(
      card("visits", "Active visits", d.visits.active, {
        icon: "stethoscope",
        iconColor: "info",
        change: d.visits.started.change,
        subtitle: `${formatCompact(d.visits.started.value)} started · ${range.toLowerCase()}`,
        chart: d.visits.started.series?.some((v) => v > 0)
          ? { type: "area", data: d.visits.started.series }
          : undefined,
      }),
    );
  }
  if (d.patients) {
    out.push(
      card("patients", "New patients", d.patients.new, {
        icon: "person.badge.plus",
        iconColor: "success",
        subtitle: `${formatCompact(d.patients.total.value)} registered in all`,
      }),
    );
  }
  if (d.billing) {
    out.push(
      card("collected", "Collected", d.billing.collected, {
        icon: "banknote",
        iconColor: "success",
        unit: currency,
        subtitle: range,
        chart: d.billing.collected.series?.some((v) => v > 0)
          ? { type: "area", data: d.billing.collected.series }
          : undefined,
      }),
      card("unpaid", "Outstanding", d.billing.unpaid, {
        icon: "creditcard",
        iconColor: "danger",
        unit: currency,
        invertChange: true,
        chart: undefined,
        subtitle: "Open and part-paid bills",
      }),
    );
  }
  if (d.orders) {
    out.push(
      card("orders", "Pending orders", d.orders.pending, {
        icon: "list.clipboard",
        iconColor: "warning",
        invertChange: true,
        subtitle: `${d.orders.lab_pending.value} awaiting the lab`,
      }),
    );
  }
  if (d.inventory) {
    out.push(
      card("stock", "Low stock", d.inventory.low_stock, {
        icon: "shippingbox.fill",
        iconColor: d.inventory.low_stock.value ? "danger" : "success",
        subtitle: `${d.inventory.expiring.value} batches expiring in 30 days`,
      }),
    );
  }
  if (d.admin) {
    out.push(
      card("users", "Active users", d.admin.active_users, {
        icon: "person.2.fill",
        iconColor: "primary",
        subtitle: d.admin.locked.value ? `${d.admin.locked.value} locked out` : "None locked out",
      }),
    );
  }
  const order = focusOrder(privileges, isSuperAdmin);
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length + 1 : i;
  };
  return [...out].sort((a, b) => rank(a.id) - rank(b.id)).slice(0, MAX_CARDS);
}

/**
 * Which headline cards a role reads first — inferred from what the role can
 * *do* (its write privileges), since read access overlaps heavily across
 * roles. A cashier leads with money, a pharmacist with stock, a lab tech
 * with the worklist, a receptionist with today's bookings.
 */
function focusOrder(privileges: readonly string[], isSuperAdmin: boolean): string[] {
  const has = (p: string) => isSuperAdmin || privileges.includes(p);
  if (isSuperAdmin || has("admin:users:manage")) return ["users", "collected", "visits", "stock", "queue"];
  if (has("billing:write")) return ["collected", "unpaid", "visits", "patients"];
  if (has("inventory:write")) return ["stock", "orders", "queue", "visits"];
  if (has("orders:write") && !has("visits:write")) return ["orders", "queue", "visits", "patients"];
  if (has("clinical:write") && has("orders:write")) return ["queue", "appointments", "visits", "orders"];
  if (has("clinical:write")) return ["queue", "visits", "appointments", "patients"];
  if (has("patients:write")) return ["appointments", "queue", "patients", "visits"];
  return ["queue", "appointments", "visits", "patients"];
}

/** Short weekday / day-of-month labels for a range's series points. */
export function dayLabels(d: DashboardData): string[] {
  const month = d.range.name === "month";
  return d.range.days.map((iso) => {
    const day = new Date(iso);
    return month
      ? String(day.getDate())
      : day.toLocaleDateString(undefined, { weekday: "short" });
  });
}
