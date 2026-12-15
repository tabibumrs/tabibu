import { useEffect, useRef, type DependencyList } from "react";
import { AppState, type AppStateStatus } from "react-native";

/**
 * Calls onActive whenever the app returns to the foreground — for a realtime
 * reconnect check (docs/architecture.md, Realtime), since a backgrounded app's socket can be
 * dropped by the OS with no close event ever firing.
 *
 * `onActive` is always called fresh (via ref), so it never needs memoizing.
 * `deps` only controls when the AppState subscription itself is recreated.
 *
 * See use-app-active.web.ts for the Page Visibility API override (same signature).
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
