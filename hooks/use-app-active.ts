import { useEffect } from "react";
import { AppState, type AppStateStatus } from "react-native";

/**
 * Calls onActive whenever the app returns to the foreground. Intended for
 * triggering a realtime-connection check (design.md §15) without waiting out
 * a reconnect backoff — a backgrounded app's socket is often silently
 * dropped by the OS with no close event ever firing.
 *
 * Native implementation: react-native's AppState. See use-app-active.web.ts
 * for the web override (Page Visibility API) — same exported signature.
 */
export function useAppActive(onActive: () => void) {
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") onActive();
      },
    );
    return () => subscription.remove();
  }, [onActive]);
}
