import { memo, useEffect } from 'react';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { tv, type VariantProps } from 'tailwind-variants';

/** Milliseconds for one full turn. */
const SPIN_DURATION = 800;
/** Milliseconds for one half of the fade that stands in for the turn. */
const PULSE_DURATION = 900;
/** How far down the fade goes. Faint enough to read as a pulse, not a flicker. */
const PULSE_FLOOR = 0.35;

const spinnerVariants = tv({
  base: 'rounded-full border-2 border-muted border-t-primary',
  variants: {
    size: {
      sm: 'h-4 w-4',
      md: 'h-6 w-6',
      lg: 'h-8 w-8 border-[3px]',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

export interface SpinnerProps extends VariantProps<typeof spinnerVariants> {
  className?: string;
  /**
   * What is loading, for a screen reader. Setting it announces a busy status
   * and puts the spinner in the accessibility tree; leave it unset when
   * something around the spinner (a loading button, a captioned row) already
   * says so.
   */
  label?: string;
}

/**
 * Rotating ring for work of unknown length, animated entirely on the UI
 * thread. Hidden from assistive technology unless `label` is given — an
 * unnamed indicator is noise standing in for information. Under reduce
 * motion it fades in place instead of stopping dead, since a still spinner
 * reads as hung.
 */
export const Spinner = memo(function Spinner({
  className,
  size,
  label,
}: SpinnerProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, {
        duration: reducedMotion ? PULSE_DURATION : SPIN_DURATION,
        easing: reducedMotion ? Easing.inOut(Easing.ease) : Easing.linear,
      }),
      -1,
      // Turn restarts (a circle already ends where it started); fade
      // reverses instead, or it would snap back to full brightness.
      reducedMotion
    );
    return () => cancelAnimation(progress);
  }, [progress, reducedMotion]);

  // Both branches set both properties: an animated property one branch omits
  // isn't reset by the other, so it'd strand a stale opacity if the setting
  // changes while mounted.
  const animatedStyle = useAnimatedStyle(() =>
    reducedMotion
      ? {
          opacity: interpolate(progress.value, [0, 1], [1, PULSE_FLOOR]),
          transform: [{ rotate: '0deg' }],
        }
      : {
          opacity: 1,
          transform: [{ rotate: `${progress.value * 360}deg` }],
        }
  );

  const announced = label != null;

  return (
    <Animated.View
      accessibilityRole={announced ? 'progressbar' : undefined}
      accessibilityLabel={label}
      accessibilityState={announced ? { busy: true } : undefined}
      accessibilityElementsHidden={!announced}
      importantForAccessibility={announced ? 'auto' : 'no-hide-descendants'}
      style={animatedStyle}
      className={spinnerVariants({ size, className })}
    />
  );
});
