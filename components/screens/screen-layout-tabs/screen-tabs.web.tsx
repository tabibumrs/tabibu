import type { ReactNode } from "react";

// Marker component — never rendered directly.
// ScreenLayoutTabs.web reads .props.name and .props.children to show the active tab.
function Tab(_: { name: string; children: ReactNode }): null {
  return null;
}

export const ScreenTabs = { Tab };
