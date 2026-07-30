import { useCallback, useState } from "react";
import { Gesture } from "react-native-gesture-handler";
import { useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { duration, easing } from "@/components/ui/animate";
import { FLICK_VELOCITY } from "@/components/ui/linear-tab/constants";

/**
 * Drives a pill that expands upward into a taller vertical menu — the
 * animation state and the flick gesture, without owning any JSX, so the
 * consumer keeps full control of its own layout/positioning (see
 * floating-tab-bar's `s.mobileRow`/`s.mobilePill`).
 *
 * `progress` (0 = collapsed, 1 = expanded) is the single value every
 * animated style derives from: the pill's height/radius, the collapsed row's
 * fade-out, and each expanded row's staggered entrance.
 *
 * Selection is deliberately NOT part of the gesture — each expanded row has
 * its own `onPress`. A drag-to-highlight-then-release-to-select variant is
 * easy to add but hard to make safe (it fires navigation on gesture end,
 * including the very flick that opened the menu), and it buys little for the
 * handful of rows this is used for.
 */
export function useExpandPill() {
  const progress = useSharedValue(0);
  const [expanded, setExpandedState] = useState(false);

  const setExpanded = useCallback(
    (value: boolean) => {
      setExpandedState(value);
      progress.value = withTiming(value ? 1 : 0, {
        duration: duration.slow,
        easing: easing.easeInOut,
      });
    },
    [progress],
  );

  const toggle = useCallback(
    () => setExpanded(!expanded),
    [setExpanded, expanded],
  );

  // Flick up to open, flick down to close. Only acts on a settled state, so a
  // flick mid-animation can't queue a competing transition.
  const panGesture = Gesture.Pan().onEnd((event) => {
    if (event.velocityY < -FLICK_VELOCITY && progress.value === 0) {
      scheduleOnRN(setExpanded, true);
    } else if (event.velocityY > FLICK_VELOCITY && progress.value === 1) {
      scheduleOnRN(setExpanded, false);
    }
  });

  return { progress, expanded, setExpanded, toggle, panGesture };
}

export { ExpandedMenuItems } from "@/components/ui/linear-tab/components/ExpandedMenuItem";
export { styles as linearTabStyles } from "@/components/ui/linear-tab/styles";
export {
  GRID_COLUMNS,
  GRID_GAP,
  expandedMenuHeight,
} from "@/components/ui/linear-tab/constants";
export type {
  OverflowMenuItem,
  ExpandedMenuItemProps,
} from "@/components/ui/linear-tab/types";
