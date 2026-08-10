import { useEffect, useRef, type DependencyList } from "react";

/**
 * Web override of use-app-active — AppState isn't meaningful in a browser;
 * the Page Visibility API is the equivalent signal. Same exported signature
 * (including the ref-held onActive + useEffect-style deps — see the native
 * version's own doc comment) as the native version.
 */
export function useAppActive(onActive: () => void, deps: DependencyList = []) {
  const onActiveRef = useRef(onActive);
  onActiveRef.current = onActive;

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") onActiveRef.current();
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
