import { router } from "expo-router";
import type { QueryParams } from "@/lib/api/http-client";
import type { ScreenLayoutConfig } from "@/types/screen-layout";

interface CreateTabChangeHandlerArgs {
  config: ScreenLayoutConfig;
  activeTabName: string;
  filterValues: Record<string, QueryParams>;
  setActiveTab: (id: string) => void;
  setFilterValues: (
    updater: (s: Record<string, QueryParams>) => Record<string, QueryParams>,
  ) => void;
}

/**
 * Single place a tab switch is ever handled, shared by
 * screen-layout-tabs.tsx and screen-layout-tabs.web.tsx (identical logic,
 * previously duplicated between them — call this fresh on every render, the
 * same way the inline version it replaced did, so it always closes over the
 * current activeTabName/filterValues). Clears the outgoing tab's own query
 * keys from the URL, sets `?tab=` plus the new tab's `presetParams` (if
 * any), and — for a preset-bearing tab — seeds `filterValues[id]` with that
 * preset so the tab's own body (reading ctx.filterValues) fetches correctly
 * without ever needing to know about routing.
 */
export function createTabChangeHandler({
  config,
  activeTabName,
  filterValues,
  setActiveTab,
  setFilterValues,
}: CreateTabChangeHandlerArgs) {
  return function handleTabChange(id: string) {
    const previousId = activeTabName; // still the outgoing tab at this point
    setActiveTab(id);

    const clearPrevious = Object.fromEntries(
      Object.keys(filterValues[previousId] ?? {}).map((k) => [k, undefined]),
    );

    const preset = config.tabs?.find((t) => t.id === id)?.presetParams;
    const newParams = preset
      ? Object.fromEntries(
          Object.entries(preset).map(([k, v]) => [
            k,
            v != null ? String(v) : undefined,
          ]),
        )
      : {};

    // Clear-old-then-set-new in one call, in this order, so a key both
    // tabs happen to use ends up correctly set to the new tab's value
    // rather than cleared right back out.
    router.setParams({ ...clearPrevious, tab: id, ...newParams });

    if (preset) {
      // Preset is the base; anything already applied to this tab earlier
      // in the session (via the filter sheet) stays layered on top rather
      // than being clobbered by re-selecting the tab.
      setFilterValues((s) => ({ ...s, [id]: { ...preset, ...(s[id] ?? {}) } }));
    }
  };
}
