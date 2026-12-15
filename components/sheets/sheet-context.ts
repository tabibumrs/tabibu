import {
  createContext,
  useContext,
  useLayoutEffect,
  type ReactElement,
  type RefObject,
} from "react";
import type { Href } from "expo-router";
import type {
  BottomSheetMethods,
  SheetAction,
  SheetMenuItem,
} from "@/components/ui/bottom-sheet";
import type { SheetParams } from "@/store/ui-store";

/** What a sheet page can do — `useSheet()`. */
export interface SheetController {
  /** This page's position in the stack (1 = the sheet's first page). */
  depth: number;
  /** Push a page inside this sheet; Back (header chevron) returns here. */
  push: (id: string, params?: SheetParams) => void;
  /** Swap this page for another in place. */
  replace: (
    id: string,
    params?: SheetParams,
    direction?: "forward" | "back",
  ) => void;
  /** Pop back to the previous page (no-op on the first page). */
  back: () => void;
  /** Pop until `depth` pages remain. */
  popTo: (depth: number) => void;
  /** Dismiss the whole sheet. */
  close: () => void;
  /** Push a screen over everything. The sheet stays where it is and is
   * there again on Back — natively hidden with its screen (iOS/Android),
   * re-presented on focus (web). */
  navigate: (href: Href) => void;
  /** The host's native sheet — for guards that dismiss it themselves. */
  sheetRef: RefObject<BottomSheetMethods | null>;
}

export const SheetControllerContext = createContext<
  (SheetController & { entryKey: string }) | null
>(null);

/** Inside a sheet page: move within the sheet, or out of it. */
export function useSheet(): SheetController {
  const ctx = useContext(SheetControllerContext);
  if (!ctx) throw new Error("useSheet must be used inside a sheet page");
  return ctx;
}

/** A page's chrome — rendered by the host around the page. */
export interface SheetChrome {
  /** Centred title in the top bar — sub-pages ("Get help"), not records:
   * a record's identity belongs in its DetailHero. */
  title?: string;
  /** A custom header in place of the title (a form's step header). */
  header?: ReactElement;
  /** Changes whenever `header` should re-render (e.g. the step index). */
  headerKey?: string;
  /** The floating footer pill — one `primary`. */
  actions?: SheetAction[];
  /** Behind the ⋯ in the top-right corner. */
  menu?: SheetMenuItem[];
  /** `false` shows an X and blocks swipe-to-dismiss (unsaved forms). */
  dismissable?: boolean;
  onRequestClose?: () => void;
}

export interface SheetChromeRegistry {
  /** Latest chrome per page — read at call time, so callbacks are never
   * stale even though the host only re-renders when the shape changes. */
  latest: RefObject<Record<string, SheetChrome>>;
  /** Snapshots the page's chrome for drawing whenever its shape changes. */
  publish: (entryKey: string, signature: string, chrome: SheetChrome) => void;
}

export const SheetChromeContext = createContext<SheetChromeRegistry | null>(
  null,
);

/** Everything about the chrome that changes what's drawn — never the
 * callbacks, which the host proxies through `latest`. */
function signatureOf(chrome: SheetChrome): string {
  return JSON.stringify([
    chrome.title,
    chrome.headerKey,
    !!chrome.header,
    chrome.dismissable,
    chrome.actions?.map((a) => [a.key, a.label, a.icon, a.primary, a.tint, a.disabled, a.loading]),
    chrome.menu?.map((m) => [m.key, m.label, m.icon, m.destructive, m.disabled]),
  ]);
}

/**
 * Declare this page's chrome (title, footer actions, ⋯ menu). Call it on
 * every render with the current values; the host redraws only when the
 * drawn shape changes, and always calls the latest callbacks.
 */
export function useSheetChrome(chrome: SheetChrome): void {
  const controller = useContext(SheetControllerContext);
  const registry = useContext(SheetChromeContext);
  if (!controller || !registry) {
    throw new Error("useSheetChrome must be used inside a sheet page");
  }
  const { entryKey } = controller;
  registry.latest.current[entryKey] = chrome;
  const signature = signatureOf(chrome);
  useLayoutEffect(() => {
    registry.publish(entryKey, signature, registry.latest.current[entryKey]);
  }, [registry, entryKey, signature]);
}
