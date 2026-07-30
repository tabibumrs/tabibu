import { useCallback, useEffect, useMemo } from "react";
import { usePathname, useRouter } from "expo-router";
import {
  MODULE_REGISTRY,
  MODULE_IDS,
  type ScreenModule,
} from "@/lib/modules";
import { MODULE_SUBJECT } from "@/lib/ability";
import { useAbilityStore } from "@/store/ability-store";
import { useUIStore } from "@/store/ui-store";
import { GROUP_ORDER } from "./constants";

// Module-level, shared across every useModuleNav() instance — not app state,
// just remembers which nested screen each tab was last showing. Not
// persisted: an empty map on a fresh app launch is correct (each tab should
// default to its root), this only matters within a live session.
const lastPathByTab: Partial<Record<string, string>> = {};

/**
 * The module list + navigation behavior shared by both the sidebar (md+) and
 * the mobile bar (!md) — which modules this user can see, which are pinned,
 * and how pressing one navigates.
 */
export function useModuleNav() {
  const pathname = usePathname();
  const router = useRouter();
  const ability = useAbilityStore((st) => st.ability);
  const starred = useUIStore((st) => st.starred);
  const toggleStar = useUIStore((st) => st.toggleStar);

  const activeTab = useMemo(() => {
    if (pathname === "/" || pathname === "/index") return "index";
    return pathname.split("/")[1] ?? "index";
  }, [pathname]);

  // Modules this user is allowed to view (CASL), in registry order.
  const accessible = useMemo(
    () => MODULE_IDS.filter((id) => ability.can("view", MODULE_SUBJECT[id])),
    [ability],
  );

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
  // below.
  useEffect(() => {
    lastPathByTab[activeTab] = pathname;
  }, [activeTab, pathname]);

  // router.navigate/dismissTo always resolve an href to a FULLY-QUALIFIED
  // nested path — expo-router's own getNavigateAction derives an explicit
  // `{screen, params}` for whatever's at the end of that href, and React
  // Navigation's nested-navigation shorthand then re-navigates that tab's
  // Stack to exactly that screen. @react-navigation/routers' TabRouter itself
  // never touches route.state (the nested Stack's own remembered screen) —
  // confirmed by reading TabRouter.js's NAVIGATE case, it only ever updates
  // key/path/params — so navigating to a tab's BARE root (e.g. "/patients")
  // is what resets it: the shorthand explicitly says "land on index",
  // discarding /patients/[id] even though nothing forced that reset
  // structurally. Navigating to the tab's *last-visited* path instead makes
  // the shorthand target the same screen the Stack is already sitting on,
  // which StackRouter's NAVIGATE case reuses rather than duplicates (its
  // "already focused" branch, since that route never lost focus — only the
  // tab did).
  //
  // Re-pressing the already-active tab is the other case: no tab switch
  // happens, so there's no bare-root href to worry about — the ask there is
  // "pop this tab's own stack to its root," which is dismissTo's POP_TO
  // action (walks the stack back to an existing route), not plain NAVIGATE
  // (which only reuses the current route if you're already sitting on it,
  // otherwise always pushes — the original duplicate-push bug).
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
