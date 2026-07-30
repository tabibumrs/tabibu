import { useEffect } from "react";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

/**
 * The tabs navigator's own `navigation` helpers, captured from inside the
 * navigator and published here for `FloatingTabBar` to use.
 *
 * Why this exists: `FloatingTabBar` renders as a *sibling* of `<Tabs>` (so it
 * can float over content and take a full-height sidebar form on md+), which
 * puts it outside the tabs navigator's React context. `useNavigation()` there
 * resolves to the parent stack, not the tabs navigator — and navigating by URL
 * path instead (`router.navigate("/patients")`) targets the index route
 * *inside* that tab's nested stack, pushing a duplicate rather than switching
 * to the tab and restoring its history.
 *
 * Only `navigation` is stored (stable for the navigator's lifetime); live state
 * is read via `getState()` at press time, so this never triggers a re-render.
 */
let tabNavigation: BottomTabBarProps["navigation"] | null = null;

export function getTabNavigation() {
  return tabNavigation;
}

/**
 * Mount inside `<Tabs tabBar={...}>` — renders nothing, so the navigator
 * reserves no space exactly as `tabBar={() => null}` did.
 */
export function TabNavBridge({ navigation }: BottomTabBarProps) {
  useEffect(() => {
    tabNavigation = navigation;
    return () => {
      // Only clear if it's still ours — guards against a remount ordering
      // where the replacement registers before this cleanup runs.
      if (tabNavigation === navigation) tabNavigation = null;
    };
  }, [navigation]);

  return null;
}
