/** Deterministic, local-only id — never sent over the wire. */
export function profileId(backendUrl: string, username: string): string {
  const url = normalizeBackendUrl(backendUrl) ?? backendUrl;
  return `${url}::${username.trim().toLowerCase()}`;
}

/** Parses + normalizes a user-entered backend URL. Null if not a valid http(s) URL. */
export function normalizeBackendUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/** Short label for an install, e.g. "clinic-a.tabibu.app". */
export function installLabelFromUrl(backendUrl: string): string {
  try {
    return new URL(backendUrl).host;
  } catch {
    return backendUrl;
  }
}
