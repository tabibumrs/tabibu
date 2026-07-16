import type { ReactNode } from "react";

export { ScreenLayoutTabs } from "./screen-layout-tabs.web";
export { ScreenLayoutScrollView } from "./screen-layout-scroll-view.web";
export { ScreenLayoutFlashList } from "./screen-layout-flashlist.web";
export { ScreenTabs } from "./screen-tabs.web";

// ScreenTab is a pure data marker with no native deps — inline here to avoid
// importing from a .tsx sibling, which this tsconfig cannot resolve from .web files.
export type ScreenTabProps = { name: string; children: ReactNode };
export function ScreenTab(_: ScreenTabProps): null {
  return null;
}
