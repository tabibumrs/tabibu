import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type { User } from "@/types/admin";
export type { HttpClient } from "./http-client";

/** GET /admin/users — `params` is a bare `QueryParams` bag, same convention
 * as `lib/api/patients.ts`'s own `listPatients`. The response rows are
 * actually `UserWithPerson` (User + given_name/family_name/email) on the Go
 * side, but nothing here needs those extra fields yet — typed as the plain
 * `User` shape already declared in types/admin.ts. */
export async function listUsers(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<User>> {
  return client.get("/v1/admin/users", { params });
}
