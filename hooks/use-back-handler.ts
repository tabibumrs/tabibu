import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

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

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBackRef.current();
      return true;
    });

    return () => subscription.remove();
  }, [enabled]);
}
