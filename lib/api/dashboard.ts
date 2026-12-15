import type { HttpClient } from "./http-client";
import type { DashboardData } from "@/types/dashboard";
export type { HttpClient } from "./http-client";

/** GET /dashboard?range=week|month — only the caller's permitted sections. */
export async function getDashboard(
  client: HttpClient,
  range: "week" | "month",
): Promise<DashboardData> {
  const res = await client.get<{ data: DashboardData }>("/v1/dashboard/", {
    params: { range },
  });
  return res.data;
}
