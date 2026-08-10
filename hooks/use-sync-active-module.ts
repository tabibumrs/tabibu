import { useEffect } from "react";
import { usePathname } from "expo-router";
import { activeModuleFromPathname } from "@/lib/modules";
import { useRouteStore } from "@/store/route-store";

/**
 * Keeps store/route-store.ts's activeModule in sync with the current route —
 * mount once at the app root (app/_layout.tsx). No visual output; this is
 * purely so non-component code (realtime update handlers) can read "which
 * module is the user on right now" outside React.
 */
export function useSyncActiveModule() {
  const pathname = usePathname();
  useEffect(() => {
    useRouteStore.getState().setActiveModule(activeModuleFromPathname(pathname));
  }, [pathname]);
}
