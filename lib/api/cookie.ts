/**
 * Parses a named cookie's value out of a raw Set-Cookie response header.
 * Defensive about shape: axios surfaces this as a single combined string on
 * some platforms/adapters and as an array of strings (one per Set-Cookie
 * header) on others.
 */
export function extractCookieValue(
  setCookie: string | string[] | undefined,
  name: string,
): string | null {
  if (!setCookie) return null;
  const headers = Array.isArray(setCookie) ? setCookie : [setCookie];
  for (const header of headers) {
    const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}
