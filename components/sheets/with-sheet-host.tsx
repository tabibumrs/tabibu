import type { ComponentType } from "react";
import { SheetHost } from "./sheet-host";

/**
 * Wraps a root detail route (app/<module>/[id].tsx) with its own global
 * sheet. Each screen context owns one, so a sheet opened on this screen
 * stays with it: push another screen and the sheet goes with this one;
 * come Back and it's still there.
 */
export function withSheetHost<P extends object>(Screen: ComponentType<P>) {
  function WithSheetHost(props: P) {
    return (
      <>
        <Screen {...props} />
        <SheetHost />
      </>
    );
  }
  WithSheetHost.displayName = `withSheetHost(${Screen.displayName ?? Screen.name})`;
  return WithSheetHost;
}
