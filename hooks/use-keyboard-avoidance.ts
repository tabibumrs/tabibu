/**
 * useKeyboardAvoidance — keep an element clear of the software keyboard.
 *
 * Unlike `KeyboardAvoidingView`, which shifts the whole subtree by the full
 * keyboard height, this measures the element itself and moves it by only its
 * actual overlap.
 *
 * - **`lift`** (default) — for an in-flow field. Re-measured every frame so it
 *   tracks scrolling, instead of freezing at the offset captured on focus.
 * - **`dock`** — for an absolutely-positioned bar pinned to the bottom edge;
 *   travels with the keyboard directly, minus any `bottomInset` already applied.
 *
 * Requires `react-native-keyboard-controller` (`npx expo install
 * react-native-keyboard-controller`) on Android — Reanimated's own
 * `useAnimatedKeyboard` fallback is deprecated, and merely calling it forces
 * Android out of `adjustResize`, which is why avoidance built on it tends to
 * work on iOS and break on Android. `PanelUIProvider` wraps `KeyboardProvider`
 * for you when the package is present.
 *
 * ```tsx
 * const { ref, onLayout, animatedStyle } = useKeyboardAvoidance();
 * <Animated.View ref={ref} onLayout={onLayout} style={animatedStyle}>
 *   <TextInput />
 * </Animated.View>
 * ```
 */
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  TurboModuleRegistry,
  useWindowDimensions,
  type LayoutChangeEvent,
  type View,
  type ViewStyle,
} from 'react-native';
import {
  measure,
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';

/** How long a lifted element takes to settle back after it stops being active. */
const SETTLE_DURATION = 200;

/** Dead band below which movement is dropped — the loop reads its own prior output, so this stops sub-pixel rounding from making it hum. */
const EPSILON = 0.5;

export type KeyboardAvoidanceMode = 'lift' | 'dock';

export interface UseKeyboardAvoidanceOptions {
  /** Set false to leave the element where it is. */
  enabled?: boolean;
  /**
   * Whether this element should react. Defaults to true (fine for a
   * composer/toolbar) — a field should pass its own focus state, or every
   * field lifts whenever any one is tapped.
   */
  active?: boolean;
  /**
   * `lift` moves an in-flow element by its overlap with the keyboard and
   * tracks it as the page scrolls. `dock` travels with the keyboard outright,
   * for an element already pinned to the bottom edge.
   */
  mode?: KeyboardAvoidanceMode;
  /** Gap to keep between the element's bottom edge and the keyboard. `lift` only. */
  offset?: number;
  /**
   * How far above the bottom edge the element already sits — usually the safe
   * area inset it is offset by. Subtracted from the travel, since the keyboard
   * covers that strip too. `dock` only.
   */
  bottomInset?: number;
}

export interface UseKeyboardAvoidanceResult {
  /** Attach to the element that should stay visible. */
  ref: AnimatedRef<View>;
  /** Attach to the same element, so a re-layout at rest cannot leave it offset. */
  onLayout: (event: LayoutChangeEvent) => void;
  /** Apply to the same element. */
  animatedStyle: ReturnType<typeof useAnimatedStyle<ViewStyle>>;
}

type KeyboardHeightHook = () => SharedValue<number>;

/**
 * Whether the controller's native module is actually present. In Expo Go the
 * JS package resolves fine but every call throws from an "unlinked" proxy, so
 * a try/catch around the require alone can't detect it.
 */
function nativeControllerPresent(): boolean {
  try {
    return TurboModuleRegistry.get('KeyboardController') !== null;
  } catch {
    return false;
  }
}

/**
 * Resolved lazily on first render (not module load, since the native registry
 * isn't ready while imports are still being evaluated) and cached forever —
 * caching also keeps this hook-safe, since the underlying hook can't change
 * between calls.
 */
let keyboardHeightImpl: KeyboardHeightHook | undefined;

function useKeyboardHeight(): SharedValue<number> {
  if (!keyboardHeightImpl) keyboardHeightImpl = resolveKeyboardHeight();
  return keyboardHeightImpl();
}

const resolveKeyboardHeight = (): KeyboardHeightHook => {
  try {
    if (!nativeControllerPresent()) return () => useAnimatedKeyboard().height;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const controller = require('react-native-keyboard-controller');
    if (typeof controller?.useReanimatedKeyboardAnimation === 'function') {
      return () => {
        // The controller reports height as a negative offset, matching the
        // translation you would apply. Normalise it to a positive height so
        // the arithmetic below reads the same either way.
        const { height } = controller.useReanimatedKeyboardAnimation();
        return height as SharedValue<number>;
      };
    }
  } catch {
    // Not installed — fall through.
  }

  return () => useAnimatedKeyboard().height;
};

/** True when the keyboard controller is driving this, rather than the fallback. */
export function hasKeyboardController(): boolean {
  try {
    if (!nativeControllerPresent()) return false;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return typeof require('react-native-keyboard-controller')
      ?.useReanimatedKeyboardAnimation === 'function';
  } catch {
    return false;
  }
}

export function useKeyboardAvoidance({
  enabled = true,
  active = true,
  mode = 'lift',
  offset = 16,
  bottomInset = 0,
}: UseKeyboardAvoidanceOptions = {}): UseKeyboardAvoidanceResult {
  const ref = useAnimatedRef<View>();
  const rawHeight = useKeyboardHeight();
  const { height: screenHeight } = useWindowDimensions();

  /** The translation currently applied, in pixels. Zero or negative. */
  const translation = useSharedValue(0);

  /*
   * `measure` warns (once per frame, flooding the log) if handed a view with
   * no layout metrics yet — before first layout, or after unmount. `laidOut`
   * guards against both: cleared in a *layout* effect's cleanup (a plain
   * effect's cleanup runs too late, after the view is already gone) and
   * whenever the worklet's own measurement comes back null. `everLaidOut`
   * lets it re-arm safely once the keyboard reopens, without re-arming before
   * the first layout.
   */
  const laidOut = useSharedValue(false);
  const everLaidOut = useSharedValue(false);
  useLayoutEffect(
    () => () => {
      laidOut.value = false;
    },
    [laidOut]
  );

  // `active` is a plain prop and the worklets below cannot read props, so it is
  // mirrored — written in an effect, because touching a shared value during
  // render is a Reanimated strict-mode violation.
  const isActive = useSharedValue(active && enabled);
  useEffect(() => {
    isActive.value = active && enabled;
  }, [active, enabled, isActive]);

  /*
   * Runs only while active and the keyboard is up (see reaction below).
   * Re-measures every frame rather than once, since scrolling/content growth
   * keeps moving the element after focus. The previous frame's translation is
   * subtracted back out of the measurement, or the callback would chase its
   * own output down the screen.
   */
  const track = useFrameCallback(() => {
    'worklet';
    const keyboardHeight = Math.abs(rawHeight.value);
    if (keyboardHeight === 0) return;
    if (!laidOut.value) return;

    const frame = measure(ref);
    if (!frame) {
      laidOut.value = false;
      return;
    }
    if (frame.height <= 0) return;

    const restingBottom = frame.pageY + frame.height - translation.value;
    const keyboardTop = screenHeight - keyboardHeight;
    const overlap = restingBottom + offset - keyboardTop;
    const next = overlap > 0 ? -overlap : 0;

    if (Math.abs(next - translation.value) > EPSILON) translation.value = next;
  }, false);

  /*
   * Tracking is switched on the transition rather than left running, so a
   * screen full of fields costs nothing until one of them is being typed into.
   * `setActive` lives on the JS side, hence the hop.
   */
  const [tracking, setTracking] = useState(false);
  useAnimatedReaction(
    () => isActive.value && Math.abs(rawHeight.value) > 0,
    (shouldTrack, wasTracking) => {
      if (shouldTrack === wasTracking) return;
      runOnJS(setTracking)(shouldTrack);

      // A keyboard opening is the other place the guard is put back, for the
      // element that was disarmed by a measurement that raced a re-layout.
      if (shouldTrack && everLaidOut.value) laidOut.value = true;

      // Moving straight from one field to another never closes the keyboard,
      // so the field being left has nothing to follow back down — it is sent
      // home explicitly, or it stays hanging where the keyboard left it.
      if (!shouldTrack && translation.value !== 0) {
        translation.value = withTiming(0, { duration: SETTLE_DURATION });
      }
    }
  );

  const { setActive } = track;
  useLayoutEffect(() => {
    setActive(tracking && mode === 'lift');
    return () => setActive(false);
  }, [tracking, mode, setActive]);

  const onLayout = useCallback(
    (_event: LayoutChangeEvent) => {
      laidOut.value = true;
      everLaidOut.value = true;
      // A layout pass while the element is at rest means its slot moved for
      // some reason other than the keyboard. Anything left over from the last
      // lift belongs to the old slot.
      if (!tracking && translation.value !== 0) translation.value = 0;
    },
    [everLaidOut, laidOut, tracking, translation]
  );

  const animatedStyle = useAnimatedStyle(() => {
    if (mode === 'dock') {
      if (!isActive.value) return { transform: [{ translateY: 0 }] };
      // Both sources are normalised to a positive height here.
      const keyboardHeight = Math.abs(rawHeight.value);
      const travel = Math.max(keyboardHeight - bottomInset, 0);
      return { transform: [{ translateY: -travel }] };
    }

    return { transform: [{ translateY: translation.value }] };
  });

  return { ref, onLayout, animatedStyle };
}
