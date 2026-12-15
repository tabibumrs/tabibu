import { useCallback, useEffect, useRef } from "react";
import { useFocusEffect } from "expo-router";
import type { HostVisibility } from "./use-host-visibility";

export type { HostVisibility } from "./use-host-visibility";

/**
 * Web: TrueSheet can't see react-native-screens here, so a sheet would stay
 * over a screen pushed on top of its own. Hide it when the host's screen
 * loses focus — keeping its page stack — and present it again, on the same
 * page, when the screen comes back (TrueSheet's navigation guide).
 */
export function useHostVisibility({
  stackLength,
  sheetRef,
  presentedRef,
  hidingRef,
}: HostVisibility): void {
  const lengthRef = useRef(stackLength);
  useEffect(() => {
    lengthRef.current = stackLength;
  }, [stackLength]);

  useFocusEffect(
    useCallback(() => {
      if (lengthRef.current > 0 && !presentedRef.current) {
        presentedRef.current = true;
        void sheetRef.current?.present();
      }
      return () => {
        if (!presentedRef.current) return;
        hidingRef.current = true;
        void sheetRef.current?.dismiss();
      };
    }, [sheetRef, presentedRef, hidingRef]),
  );
}
