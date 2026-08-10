import { useEffect, useRef, type DependencyList } from "react";
import { AppState, type AppStateStatus } from "react-native";

/**
 * Calls onActive whenever the app returns to the foreground. Intended for
 * triggering a realtime-connection check (design.md §15) without waiting out
 * a reconnect backoff — a backgrounded app's socket is often silently
 * dropped by the OS with no close event ever firing.
 *
 * `onActive` is always called fresh (held in a ref, updated every render) —
 * a caller never needs to memoize it to avoid a stale closure. `deps`
 * mirrors useEffect's own dependency array and controls only when the
 * underlying AppState subscription itself is torn down/recreated (default
 * `[]` — subscribe once) — pass the values `onActive` actually reads (e.g.
 * `[isAuthenticated, activeProfileId]`) if you want that documented rather
 * than implicit, though correctness doesn't depend on it since the ref
 * always calls the latest closure regardless.
 *
 * Native implementation: react-native's AppState. See use-app-active.web.ts
 * for the web override (Page Visibility API) — same exported signature.
 */
export function useAppActive(onActive: () => void, deps: DependencyList = []) {
  const onActiveRef = useRef(onActive);
  onActiveRef.current = onActive;

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") onActiveRef.current();
      },
    );
    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
