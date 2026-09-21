/**
 * MorphingActivityIndicator — a glass pill with a spinner, plus a label that
 * rotates through concurrent operations' labels (`TextAnimation.Rotating`)
 * once "escalated": either `active` has held for `TEXT_REVEAL_DELAY_MS` (a
 * quick refresh never earns a label), or more than one operation is running
 * at once. Escalation is a one-way ratchet for the life of one active
 * session, resetting only once fully inactive.
 *
 * Presence scrubs 1:1 with `pull-progress.ts`'s global `pullProgress` while
 * a pull is only priming, then locks fully present once `active` —
 * mirroring a native pull-to-refresh spinner scaling in with the finger.
 *
 * Purely presentational (no store dependency); `RefreshIndicatorHost` wires
 * it to `store/ui-store.ts` and positions it on screen.
 */
import { useEffect, useState } from "react";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Glass } from "@/components/ui/glass";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { TextAnimation } from "@/components/ui/text-animation";
import { impactKnock } from "@/lib/haptics";
import { useThemeColor } from "@/hooks/use-theme-color";
import { pullProgress } from "./pull-progress";

/** How long the indicator has to stay `active` before it earns a label and
 * a spinning icon — a quick refresh never gets past the bare, static icon. */
const TEXT_REVEAL_DELAY_MS = 10_000;

const SPINNER_SIZE = 16;
/** Comfortably more than half of either the icon-only or icon+text state's
 * real height (~28–34px) — clips to a genuine stadium shape in both, rather
 * than needing to be recomputed per state. */
const PILL_RADIUS = 18;

/** Whether the indicator has earned more than a static icon: either it's
 * been running long enough on its own, or more than one thing is running at
 * once (worth saying immediately, whatever the clock says). */
function useEscalated(active: boolean, concurrent: boolean): boolean {
  const [escalated, setEscalated] = useState(false);

  /*
   * Reset-on-stop and escalate-on-concurrent are pure derivations of this
   * render's props, so they run during render, not in an effect.
   * `prevActive` lets the reset tell "just stopped" from "still stopped".
   */
  const [prevActive, setPrevActive] = useState(active);
  if (active !== prevActive) {
    setPrevActive(active);
    if (!active) setEscalated(false);
  }
  if (active && concurrent && !escalated) {
    setEscalated(true);
  }

  /*
   * The one genuine effect: the solo-operation clock. Guarded on `escalated`
   * so a `concurrent` window dropping back to one doesn't arm a redundant
   * second timer.
   */
  useEffect(() => {
    if (!active || concurrent || escalated) return;
    const timer = setTimeout(() => setEscalated(true), TEXT_REVEAL_DELAY_MS);
    return () => clearTimeout(timer);
  }, [active, concurrent, escalated]);

  return escalated;
}

export interface MorphingActivityIndicatorProps {
  /** What's running, one label per concurrent operation. Rendered through
   * `TextAnimation.Rotating` — a single label just sits there ("one string
   * never rotates, which is a valid state"); more than one morphs from each
   * to the next so every concurrent operation gets its turn on screen. */
  labels: string[];
  /** At least one operation is genuinely registered (not just a pull that
   * hasn't committed) — locks the indicator fully present regardless of the
   * live scroll position. */
  active: boolean;
}

export function MorphingActivityIndicator({
  labels,
  active,
}: MorphingActivityIndicatorProps) {
  const escalated = useEscalated(active, labels.length > 1);
  const iconColor = useThemeColor("foreground");

  // A little extra pop the instant a primed pull becomes a real commit —
  // layered on top of (not instead of) the 1:1 pull-driven scale below, so
  // the moment of activation still reads as an event rather than the
  // pull-progress curve just happening to reach 1.
  const activatePulse = useSharedValue(1);
  useEffect(() => {
    if (active) {
      activatePulse.value = withSpring(1.08, { damping: 8, stiffness: 300 });
      activatePulse.value = withSpring(1, { damping: 10, stiffness: 200 });
    }
  }, [active, activatePulse]);

  // One haptic tick the instant a pull first crosses the commit threshold —
  // not on every frame it happens to sit past 1, and never once the pull
  // has already become a real operation (a spinning RefreshControl's own
  // resting offset can otherwise re-cross the threshold repeatedly).
  const crossed = useSharedValue(false);
  useAnimatedReaction(
    () => pullProgress.value >= 1 && !active,
    (isCrossed, wasCrossed) => {
      if (isCrossed && !wasCrossed) runOnJS(impactKnock)();
      crossed.value = isCrossed;
    },
  );

  const containerStyle = useAnimatedStyle(() => {
    const presence = active ? 1 : pullProgress.value;
    return {
      opacity: presence,
      transform: [
        {
          scale:
            interpolate(presence, [0, 1], [0.6, 1], "clamp") *
            activatePulse.value,
        },
      ],
    };
  });

  return (
    <Animated.View style={containerStyle}>
      <Glass
        disabled
        radius={PILL_RADIUS}
        fallbackClassName="bg-card border border-border"
        style={{
          borderRadius: PILL_RADIUS,
          padding: 7,
          gap: 8,
          flexDirection: "row",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        <IconSymbol
          name={active ? "spin.progress.indicator" : "progress.indicator"}
          size={SPINNER_SIZE}
          color={iconColor}
        />
        {escalated && labels.length > 0 ? (
          <TextAnimation.Rotating
            text={labels}
            duration={2000}
            size="sm"
            weight="medium"
            className="text-foreground"
          />
        ) : null}
      </Glass>
    </Animated.View>
  );
}
