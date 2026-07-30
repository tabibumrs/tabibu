import { useCallback, useMemo } from "react";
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
import { getTabNavigation } from "./tab-nav-bridge";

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

  // Navigating by URL path (`router.navigate("/patients")`) targets the index
  // route *inside* that tab's nested stack, so returning to a tab pushes a
  // duplicate instead of restoring what the user had open there. Going through
  // the tabs navigator switches tabs properly — preserving each tab's own stack
  // history — and its built-in `tabPress` handler pops to top when the
  // already-active tab is pressed. The navigator is reached via TabNavBridge
  // because this bar renders outside it; see tab-nav-bridge.tsx.
  const navigate = useCallback(
    (id: ScreenModule) => {
      const routeName = id === "dashboard" ? "index" : id;
      const nav = getTabNavigation();
      const state = nav?.getState?.();

      // Bridge not mounted yet (or the route isn't a tab) — fall back to path
      // navigation so a press is never simply swallowed.
      const route = state?.routes.find((r) => r.name === routeName);
      if (!nav || !state || !route) {
        router.navigate((id === "dashboard" ? "/" : `/${id}`) as any);
        return;
      }

      const isFocused = state.routes[state.index]?.name === routeName;

      const event = nav.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });

      // Already focused → the navigator's own tabPress listener pops that
      // tab's stack to top, so there's nothing to do here.
      if (!isFocused && !event.defaultPrevented) {
        nav.navigate(routeName);
      }
    },
    [router],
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
