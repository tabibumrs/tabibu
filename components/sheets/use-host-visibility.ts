import type { RefObject } from "react";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";

export interface HostVisibility {
  stackLength: number;
  sheetRef: RefObject<BottomSheetMethods | null>;
  presentedRef: RefObject<boolean>;
  hidingRef: RefObject<boolean>;
}

/**
 * Native: nothing to do. TrueSheet hides a sheet together with the screen
 * that presented it when another screen is pushed over, and restores it on
 * Back — on iOS via the patched react-native-screens
 * (patches/react-native-screens+*.patch), on Android natively. See
 * use-host-visibility.web.ts for the browser.
 */
export function useHostVisibility(_: HostVisibility): void {}
