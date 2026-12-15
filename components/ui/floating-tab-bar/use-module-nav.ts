import { useCallback, useEffect, useMemo } from "react";
import { usePathname, useRouter, useSegments } from "expo-router";
import {
  MODULE_REGISTRY,
  activeModuleFromPathname,
  type ScreenModule,
} from "@/lib/modules";
import { useVisibleModules } from "@/hooks/use-visible-modules";
import { useUIStore } from "@/store/ui-store";
import { GROUP_ORDER } from "./constants";

// Shared across every useModuleNav() instance, not persisted — an empty map
// on launch is correct since each tab should default to its root.
const lastPathByTab: Partial<Record<string, string>> = {};

/**
 * The module list + navigation behavior shared by both the sidebar (md+) and
 * the mobile bar (!md) — which modules this user can see, which are pinned,
 * and how pressing one navigates.
 */
export function useModuleNav() {
  const pathname = usePathname();
  const segments = useSegments();
  const router = useRouter();
  const starred = useUIStore((st) => st.starred);
  const toggleStar = useUIStore((st) => st.toggleStar);

  const activeTab = useMemo(
    () => activeModuleFromPathname(pathname),
    [pathname],
  );

  // Modules this user is allowed to view AND whose department (if
  // department-gated) actually exists on this hospital's backend.
  const accessible = useVisibleModules();

  // Collapsed rail = dashboard + the user's starred modules (settings is pinned
  // separately at the bottom). Expanded rail = the full accessible catalog so
  // the user can manage stars in place.
  const pinnedModules = useMemo(
    () =>
      accessible.filter(
        (id) =>
          id !== "settings" && (id === "dashboard" || starred.includes(id)),
      ),
    [accessible, starred],
  );

  const grouped = useMemo(() => {
    // dashboard is pinned above all groups; settings is pinned below
    const main = accessible.filter(
      (id) => id !== "settings" && id !== "dashboard",
    );
    return GROUP_ORDER.map((group) => ({
      group,
      modules: main.filter((id) => MODULE_REGISTRY[id].group === group),
    })).filter((g) => g.modules.length > 0);
  }, [accessible]);

  // Keeps lastPathByTab current — read at press time inside navigate(), see
  // below. Only paths inside the tabs shell count: a root detail screen
  // (/patients/[id] opened from Visits) shares its module's URL prefix but
  // isn't part of that tab — remembering it would send the Patients tab
  // back to whichever patient was last opened from anywhere.
  const inTabs = segments[0] === "(tabs)";
  useEffect(() => {
    if (inTabs) lastPathByTab[activeTab] = pathname;
  }, [activeTab, pathname, inTabs]);

  // Navigating to a tab's bare root (e.g. "/patients") resets its stack to
  // index, discarding e.g. /patients/[id] — TabRouter never touches nested
  // stack state, so React Navigation's shorthand does that reset itself.
  // Navigating to the tab's last-visited path instead keeps it on the same
  // screen the Stack is already showing. Re-pressing the active tab is
  // different: no tab switch happens, so we explicitly pop to root via
  // dismissTo (POP_TO), not plain NAVIGATE (which would push a duplicate).
  const navigate = useCallback(
    (id: ScreenModule) => {
      const rootHref = (id === "dashboard" ? "/" : `/${id}`) as any;
      const routeName = id === "dashboard" ? "index" : id;
      if (activeTab === routeName) {
        router.dismissTo(rootHref);
      } else {
        const lastHref = lastPathByTab[routeName] ?? rootHref;
        router.navigate(lastHref as any);
      }
    },
    [router, activeTab],
  );

  const isActive = useCallback(
    (id: ScreenModule) =>
      id === "dashboard" ? activeTab === "index" : activeTab === id,
    [activeTab],
  );

  return {
    accessible,
    pinnedModules,
    grouped,
    starred,
    toggleStar,
    navigate,
    isActive,
  };
}
