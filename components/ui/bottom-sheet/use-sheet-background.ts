import { useState } from "react";
import { Platform } from "react-native";
import type {
  BackgroundBlur,
  DetentChangeEvent,
} from "@lodev09/react-native-true-sheet";
import { useThemeColor } from "@/hooks/use-theme-color";
import { hasGlass } from "@/components/ui/glass";

const IsIOS = Platform.OS === "ios";

/** At/above this fraction, iOS stops rendering the sheet detached and
 * loses Liquid Glass - confirmed on-device. Below it, both work. Compared
 * only against the sheet's live current detent (via onDetentChange) -
 * never against its static detents array, which just lists reachable
 * heights and says nothing about which one is active right now (a sheet
 * with detents [0.5, 1] sitting at 0.5 still needs the blur; checking
 * "does 1 exist in this array" would wrongly give it the flat surface even
 * then). */
const TALL_DETENT_THRESHOLD = 0.9;

export interface SheetBackground {
  backgroundColor?: string;
  backgroundBlur?: BackgroundBlur;
}

export interface UseSheetBackgroundResult extends SheetBackground {
  /** Wire to the sheet's own onDetentChange on iOS for a correct live
   * background as the user drags between detents. Non-iOS callers can
   * ignore this (or wire it anyway - it's a no-op there), since the
   * non-iOS background never depends on the live detent at all. */
  onDetentChange: (e: DetentChangeEvent) => void;
}

/**
 * On iOS, background live-tracks whichever detent the sheet is currently
 * at, via onDetentChange: Liquid Glass while small, a flat card surface
 * once expanded to >= TALL_DETENT_THRESHOLD (iOS stops rendering the sheet
 * detached past that point, confirmed on-device).
 *
 * On Android/web there's no Liquid Glass at all, so the answer is always
 * the flat card color - computed directly from the reactive `cardColor`
 * value on every render, not routed through onDetentChange/useState at
 * all. Two real bugs that shape this split:
 * - A platform whose TrueSheet build doesn't fire onDetentChange on
 *   mount/present (web, confirmed) would otherwise sit with no background
 *   until one arrived, if ever.
 * - A one-time state snapshot taken only at mount would go stale if the
 *   theme changes (dark/light toggle) while the sheet stays open, since
 *   nothing on the non-iOS path would ever call setBackground again to
 *   refresh it.
 */
export function useSheetBackground(): UseSheetBackgroundResult {
  const cardColor = useThemeColor("card");
  const [iosBackground, setIosBackground] = useState<SheetBackground>({});

  function onDetentChange(e: DetentChangeEvent) {
    if (!IsIOS) return; // non-iOS is computed directly below, not via state
    if (e.nativeEvent.detent >= TALL_DETENT_THRESHOLD) {
      return setIosBackground({ backgroundColor: cardColor });
    }
    setIosBackground({
      backgroundBlur: hasGlass ? undefined : "system-material",
    });
  }

  const background = IsIOS ? iosBackground : { backgroundColor: cardColor };
  return { ...background, onDetentChange };
}
