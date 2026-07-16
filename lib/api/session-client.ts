import { HttpClient } from "./http-client";

export type SessionClientOpts = {
  /** Reads the active profile's current token on every request. */
  getAuthToken?: () => string | null;
  /** Called when the server returns 401. No-op if not provided. */
  onUnauthorized?: () => void;
};

/**
 * Returns a memoized HttpClient for the given backend URL.
 *
 * Two separate caches are maintained — one for authenticated clients (with
 * getAuthToken) and one for anonymous clients (login, health checks). This
 * prevents a client created without getAuthToken (e.g. during the URL health
 * check) from being returned when an authenticated client is later requested
 * for the same URL, which would silently drop the Authorization header.
 */
const authClients = new Map<string, HttpClient>();
const anonClients = new Map<string, HttpClient>();

export function getSessionClient(
  backendUrl: string,
  opts: SessionClientOpts = {},
): HttpClient {
  const cache = opts.getAuthToken ? authClients : anonClients;
  const existing = cache.get(backendUrl);
  if (existing) {
    // Keep the handler current — the cached client may have been created before
    // the session store wired up its onUnauthorized (e.g. from app API code that
    // calls getSessionClient directly before any store action runs).
    if (opts.onUnauthorized !== undefined) {
      existing.onUnauthorized = opts.onUnauthorized;
    }
    return existing;
  }

  const client = new HttpClient({
    baseUrl: backendUrl,
    getAuthToken: opts.getAuthToken,
    onUnauthorized: opts.onUnauthorized,
  });
  cache.set(backendUrl, client);
  return client;
}
