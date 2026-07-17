import { useEffect } from "react";

/**
 * Web override of use-app-active — AppState isn't meaningful in a browser;
 * the Page Visibility API is the equivalent signal. Same exported signature
 * as the native version.
 */
export function useAppActive(onActive: () => void) {
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") onActive();
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
  }, [onActive]);
}
