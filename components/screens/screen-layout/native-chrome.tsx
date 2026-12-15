import type { ScreenActionConfig, ScreenLayoutConfig } from "@/types/screen-layout";

export interface ScreenNativeChromeProps {
  config: ScreenLayoutConfig;
  actions: ScreenActionConfig[];
  activeTab: string;
}

/** Native navigation-bar chrome is iOS 26+ only (native-chrome.ios.tsx);
 * everywhere else the screen keeps its own top row. */
export function useNativeChrome(_config: ScreenLayoutConfig): boolean {
  return false;
}

export function ScreenNativeChrome(_props: ScreenNativeChromeProps) {
  return null;
}
