import { useMemo } from "react";
import { Platform } from "react-native";
import { useSessionStore } from "@/store/session-store";

/** Absolute URL for a server-relative file URL (`/v1/files/:id/content`,
 * what `photo_url` and `StoredFile.url` carry) against the active profile's
 * backend. Absolute URLs pass through. */
export function resolveFileUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|file:|blob:|data:)/i.test(url)) return url;
  const { activeProfileId, profiles } = useSessionStore.getState();
  const base = profiles.find((p) => p.id === activeProfileId)?.backendUrl;
  if (!base) return url;
  return base.replace(/\/+$/, "") + (url.startsWith("/") ? url : `/${url}`);
}

/**
 * An expo-image `source` for a stored file. The content route is
 * auth-gated: native sends the session token as a header; web renders a
 * plain <img>, which can't carry one, so the token rides as ?token= (the
 * route accepts it, like the WebSocket routes). Memoized on its inputs so
 * expo-image doesn't see a new source every render.
 */
export function useFileSource(url: string | undefined) {
  const token = useSessionStore((s) => s.activeToken);
  const backend = useSessionStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId)?.backendUrl,
  );
  return useMemo(() => {
    const uri = resolveFileUrl(url);
    if (!uri) return undefined;
    const isServerFile =
      !!backend && uri.startsWith(backend.replace(/\/+$/, ""));
    if (!isServerFile || !token) return { uri };
    if (Platform.OS === "web") {
      const sep = uri.includes("?") ? "&" : "?";
      return { uri: `${uri}${sep}token=${encodeURIComponent(token)}` };
    }
    return { uri, headers: { Authorization: `Bearer ${token}` } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, token, backend]);
}

/** resolveFileUrl plus the session token as ?token= — for opening a stored
 * file outside an image (a document in a new tab / the system viewer),
 * where no Authorization header can go along. */
export function authorizedFileUrl(url: string | undefined): string | undefined {
  const uri = resolveFileUrl(url);
  const token = useSessionStore.getState().activeToken;
  if (!uri || !token || !/\/v1\/files\//.test(uri)) return uri;
  return `${uri}${uri.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;
}
