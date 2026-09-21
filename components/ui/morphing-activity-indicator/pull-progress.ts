/**
 * Global pull-to-refresh progress (0 at rest, 1 past commit threshold), read
 * by `MorphingActivityIndicator` to scrub its "priming" state live with the
 * finger.
 *
 * `makeMutable`, not `useSharedValue`: the scroll view doing the pulling and
 * `RefreshIndicatorHost` drawing the indicator are unrelated components, so
 * a module-level mutable is what lets one write and the other read, off the
 * JS thread, with nothing in common but this module.
 *
 * One value, not one per scroll view — only one screen is pullable at a
 * time. RN's `RefreshControl` itself has no continuous drag-progress
 * callback (only `refreshing`/`onRefresh`), so it stays wired only for that
 * commit signal and Android's overscroll capture; this value is a separate,
 * continuous channel read straight off each host's scroll position.
 */
import { Extrapolation, interpolate, makeMutable } from 'react-native-reanimated';

/** How far (in points) a pull has to travel before it's a commit, not a
 * gesture — roughly what the platform's own RefreshControl treats as its
 * trigger distance. */
export const PULL_THRESHOLD = 64;

export const pullProgress = makeMutable(0);

/** Worklet — call from any scroll handler with the raw, unclamped
 * `contentOffset.y` (negative while overscrolled past the top). Centralizes
 * the interpolate-and-clamp math so all three host call sites agree on
 * exactly the same curve. */
export function reportPullProgress(offsetY: number) {
  'worklet';
  pullProgress.value = interpolate(
    offsetY,
    [-PULL_THRESHOLD, 0],
    [1, 0],
    Extrapolation.CLAMP,
  );
}
