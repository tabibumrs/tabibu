/**
 * Module API scaffold. Add typed functions here as backend endpoints are built.
 * All calls go through getSessionClient from session-client.ts so auth and
 * base URL are automatically resolved from the active profile.
 *
 * Example pattern:
 *   export async function list(client: HttpClient): Promise<...[]> {
 *     return client.get("/v1/<module>");
 *   }
 */
export type { HttpClient } from "./http-client";
