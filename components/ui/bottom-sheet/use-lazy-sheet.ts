import { useCallback, useEffect, useRef, useState } from "react";
import type { TrueSheet } from "@lodev09/react-native-true-sheet";

/**
 * Mount-while-shown lifecycle for a controlled (`open`-driven) nested sheet —
 * SelectSheet, ComboboxSheet, PopoverBottomSheet.
 *
 * Every TrueSheet allocates a native view controller and keeps its whole
 * React subtree alive for as long as it's mounted, presented or not. A form
 * with a handful of select fields, on a screen that stays mounted in the
 * navigation stack, would otherwise accumulate one live sheet per field
 * ever opened. So the sheet mounts when `open` turns true and unmounts again
 * once it has finished dismissing (`onDidDismiss`) — not merely once `open`
 * turns false, which would cut the dismiss animation off.
 *
 * Spread `onDidDismiss` onto the TrueSheet; it also calls `onDismissed`
 * (the caller's own close/onOpenChange(false)).
 */
export function useLazySheet(open: boolean, onDismissed: () => void) {
  const sheetRef = useRef<TrueSheet>(null);
  const presentedRef = useRef(false);
  const [mounted, setMounted] = useState(open);

  // Derived during render, not in an effect: the sheet has to be in the
  // tree on the same commit `open` turns true, so the present() below finds
  // its ref.
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    if (open) {
      if (presentedRef.current) return;
      presentedRef.current = true;
      void sheetRef.current?.present();
    } else if (presentedRef.current) {
      // Only ever dismiss what was presented — dismissing a sheet that never
      // was throws natively ("No sheet found with tag …").
      void sheetRef.current?.dismiss();
    }
  }, [open, mounted]);

  const onDidDismiss = useCallback(() => {
    presentedRef.current = false;
    setMounted(false);
    onDismissed();
  }, [onDismissed]);

  return { sheetRef, mounted, onDidDismiss };
}

/**
 * The same idea for an imperatively-driven sheet (BottomSheet's own
 * `present()`/`dismiss()` ref API): `active` gates the *whole* TrueSheet —
 * shell and content — from `present()` until `onDidDismiss`. A screen that
 * merely has a sheet (a filter sheet, on every pushed detail screen) then
 * holds no native sheet controller, no form, no nested sheets and no glass
 * until it's actually opened.
 *
 * `present()` mounts the sheet first and presents on the next commit (once
 * its ref exists), so an `"auto"` detent still measures real content.
 */
export function useLazyContent(sheetRef: React.RefObject<TrueSheet | null>) {
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  const pendingRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!active || !pendingRef.current) return;
    const resolve = pendingRef.current;
    pendingRef.current = null;
    void (sheetRef.current?.present() ?? Promise.resolve()).then(
      resolve,
      resolve,
    );
  }, [active, sheetRef]);

  const present = useCallback((): Promise<void> => {
    // Already showing its content (e.g. re-presenting at a new detent):
    // nothing to mount, present straight away.
    if (activeRef.current) {
      return sheetRef.current?.present() ?? Promise.resolve();
    }
    activeRef.current = true;
    return new Promise<void>((resolve) => {
      pendingRef.current = resolve;
      setActive(true);
    });
  }, [sheetRef]);

  const onDidDismiss = useCallback(() => {
    activeRef.current = false;
    setActive(false);
  }, []);

  return { active, present, onDidDismiss };
}
