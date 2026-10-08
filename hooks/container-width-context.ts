import { createContext } from "react";

/**
 * Ancestor override for `useBreakpoint()`'s width. `null` (no provider
 * above) falls back to `useWindowDimensions()`, unchanged from before this
 * existed. `ScreenLayoutSplitView` (components/screens/screen-layout-split-view)
 * provides its own measured pane width around each pane's content, so
 * `ScreenLayout`/`ScreenLayoutTabs` and everything they render classify
 * their own chrome off the *pane's* width instead of the whole window —
 * every existing `useBreakpoint()` call site gets this for free, with no
 * changes to any of them.
 */
export const ContainerWidthContext = createContext<number | null>(null);
