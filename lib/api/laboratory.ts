/**
 * Module API scaffold. Add typed functions here as backend endpoints are built.
 * All calls go through getSessionClient from session-client.ts so auth and
 * base URL are automatically resolved from the active profile.
 *
 * List* endpoints return the {data, options} envelope, not a bare array —
 * see types/api.ts's ListResponse<T> doc comment and design.md's "List
 * response envelope" section (lib/api/extensions.ts's listExtensions is the
 * reference implementation).
 *
 * Example pattern:
 *   import type { ListResponse } from "@/types/api";
 *   export async function list(client: HttpClient): Promise<ListResponse<...>> {
 *     return client.get("/v1/<module>");
 *   }
 */
export type { HttpClient } from "./http-client";
