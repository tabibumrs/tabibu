/**
 * Module API scaffold — add typed functions as backend endpoints are built,
 * routed through getSessionClient (session-client.ts). List* endpoints
 * return the {data, options} envelope, not a bare array (see types/api.ts's
 * ListResponse<T> and lib/api/extensions.ts's listExtensions for the
 * reference implementation).
 */
export type { HttpClient } from "./http-client";
