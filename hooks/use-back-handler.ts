import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Active handlers, newest last — mirrors BackHandler's own newest-first
 * dispatch, so `dispatchBackPress` below picks the same one it would.
 */
const handlers: { current: () => void }[] = [];

/**
 * Runs a handler when the Android hardware back button is pressed — so an
 * open overlay can dismiss itself instead of the back gesture navigating away
 * and orphaning it. Android-only, gated on `enabled`.
 *
 * ```tsx
 * useBackHandler(open && dismissible, () => setOpen(false));
 * ```
 */
export function useBackHandler(enabled: boolean, onBack: () => void): void {
  // Held in a ref so a caller passing an inline `() => setOpen(false)` does not
  // resubscribe the listener on every render — only a change in `enabled` does.
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (Platform.OS !== 'android' || !enabled) return;

    handlers.push(onBackRef);
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBackRef.current();
      return true;
    });

    return () => {
      subscription.remove();
      const index = handlers.lastIndexOf(onBackRef);
      if (index !== -1) handlers.splice(index, 1);
    };
  }, [enabled]);
}

/**
 * Runs the most recently registered `useBackHandler` handler. For a native
 * `Modal`: while one is visible, Android routes the back button to its
 * `onRequestClose` and BackHandler never hears it — this forwards it to the
 * overlay that would have handled it. Returns whether one ran.
 */
export function dispatchBackPress(): boolean {
  const top = handlers[handlers.length - 1];
  if (!top) return false;
  top.current();
  return true;
}
