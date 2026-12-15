/** Mirrors `modules/dashboard/models` — GET /dashboard. Each section is
 * present only when the caller's role may see that data, which is what
 * makes the home screen differ per role. */
export interface DashboardMetric {
  value: number;
  /** Percent vs the previous period; absent when there's no baseline. */
  change?: number;
  /** One point per day of the range. */
  series?: number[];
  unit?: string;
}

export interface NamedCount {
  name: string;
  value: number;
}

export interface DashboardAppointmentItem {
  id: number;
  patient_id: string;
  given_name: string;
  family_name: string;
  photo_url?: string;
  department: string;
  scheduled_at: string;
  duration_mins: number;
  status: string;
}

export interface DashboardData {
  range: { name: "week" | "month"; from: string; to: string; days: string[] };
  patients?: {
    new: DashboardMetric;
    total: DashboardMetric;
    flow_new: number[];
    flow_returning: number[];
  };
  queue?: {
    waiting: DashboardMetric;
    by_priority: NamedCount[] | null;
    longest_wait_mins: number;
    average_wait_mins: number;
  };
  visits?: {
    active: DashboardMetric;
    started: DashboardMetric;
    by_department: NamedCount[] | null;
  };
  appointments?: {
    today: DashboardMetric;
    upcoming: DashboardMetric;
    list: DashboardAppointmentItem[] | null;
    next?: DashboardAppointmentItem;
  };
  orders?: {
    pending: DashboardMetric;
    lab_pending: DashboardMetric;
    by_status: NamedCount[] | null;
  };
  billing?: { unpaid: DashboardMetric; collected: DashboardMetric; billed: DashboardMetric };
  inventory?: { low_stock: DashboardMetric; expiring: DashboardMetric; items: DashboardMetric };
  admin?: { active_users: DashboardMetric; locked: DashboardMetric };
}
