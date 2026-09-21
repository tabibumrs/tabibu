/**
 * Optional bridge to the platform's haptic engine. `expo-haptics` is
 * resolved lazily; a component with `haptics` set is silent (not broken)
 * when the package is absent. `npx expo install expo-haptics`.
 */
import { Platform } from 'react-native';

interface HapticsModule {
  selectionAsync: () => Promise<void>;
  impactAsync: (style?: unknown) => Promise<void>;
  ImpactFeedbackStyle?: Record<string, unknown>;
}

let resolved = false;
let module: HapticsModule | null = null;

/**
 * The haptics module, or null when it is not installed or the platform has no
 * engine behind it. Resolved once and cached — a failed require is not retried
 * on every keystroke.
 */
function getHaptics(): HapticsModule | null {
  if (resolved) return module;
  resolved = true;

  // Web has no haptic engine; the Vibration API is a different thing and a
  // worse one — a buzz where a tick was meant.
  if (Platform.OS === 'web') return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('expo-haptics') as HapticsModule;
  } catch {
    module = null;
  }

  return module;
}

/** Whether a haptic will actually be felt. */
export function hasHaptics(): boolean {
  return getHaptics() !== null;
}

/**
 * The light tick for moving between options (segmented control, picker,
 * section marker) — deliberately not an impact, since anything heavier gets
 * tiring firing on scroll. Fire-and-forget: a rejected haptic isn't worth
 * an unhandled rejection.
 */
export function selectionTick(): void {
  void getHaptics()?.selectionAsync().catch(() => {});
}

/**
 * The knock for a thing coming loose or landing (a row lifted from a list,
 * a card dropped into place). An impact, not a selection — it marks a
 * state change, not a value change, so the lightest feedback isn't enough.
 * `medium` reads as picking something up without reading as an error;
 * degrades gracefully if the style constant or the package is missing.
 */
export function impactKnock(): void {
  const haptics = getHaptics();
  if (!haptics) return;
  void haptics
    .impactAsync(haptics.ImpactFeedbackStyle?.Medium)
    .catch(() => {});
}
