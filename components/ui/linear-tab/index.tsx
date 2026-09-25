import { useCallback, useState } from "react";
import { Gesture } from "react-native-gesture-handler";
import { useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { duration, easing } from "@/components/ui/animate";
import { FLICK_VELOCITY } from "@/components/ui/linear-tab/constants";

/**
 * Drives a pill that expands into a vertical menu — animation state and the
 * flick gesture only, no JSX, so the consumer owns its own layout.
 * `progress` (0/1) is the single value every animated style derives from.
 *
 * Selection is deliberately not part of the gesture (each row has its own
 * `onPress`) — drag-to-select is easy to add but unsafe: it would fire
 * navigation on gesture end, including the flick that opened the menu.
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
  // flick mid-animation can't queue a competing transition. failOffsetX cedes
  // a horizontal drag to the icon row's own SegmentControl gesture nested
  // inside this same pill, instead of this (outer, unconstrained-by-default)
  // detector racing it for the touch.
  const panGesture = Gesture.Pan()
    .failOffsetX([-10, 10])
    .onEnd((event) => {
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
