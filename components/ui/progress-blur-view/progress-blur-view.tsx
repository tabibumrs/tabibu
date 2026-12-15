/**
 * ProgressBlurView — a hardware-accelerated blur that's strongest at one
 * edge and fades to fully clear at the opposite one (`expo-backdrop`'s
 * `ProgressiveBlurView`, built on public iOS/Android blur APIs). Replaces
 * the hand-rolled MaskedView + expo-blur fade this app used before for the
 * same effect — see progress-blur-view.web.tsx for the web fallback, which
 * reuses that exact technique (expo-backdrop's own web build throws; see
 * its README's Platforms section).
 *
 * Needs the scroll view behind it to be discoverable by
 * `ProgressiveBlurView`'s own native "find the scroll view behind me" walk
 * (see its README) — inside `react-native-collapsible-tab-view`'s header
 * (ScreenLayoutTabsHeader), that walk can otherwise latch onto
 * `react-native-pager-view`'s own internal scroll container instead of the
 * active tab's real content. See ScreenLayoutTabsHeader's own doc comment
 * for how that's kept correct.
 *
 * Only mounted while its screen is focused. Each instance is a live backdrop
 * blur plus a full-width gradient mask — offscreen-rendered surfaces, a
 * repeating scroll-view-search timer and scroll observers — and every
 * ScreenLayout screen carries two. With every visited module's index screen
 * (and each detail screen under the current one) kept mounted, that was
 * dozens of blur surfaces nobody could see. A purely visual, stateless view,
 * so remounting on refocus costs nothing (unlike Glass, which can't survive
 * a remount — see glass.tsx).
 */
import {
  ProgressiveBlurView,
  type ProgressiveBlurEdge,
  type BlurTint,
} from "expo-backdrop";
import type { StyleProp, ViewStyle } from "react-native";
import { useIsFocused } from "expo-router";
import { useThemeMode } from "@/hooks/use-theme";

export interface ProgressBlurViewProps {
  /** Which edge is fully blurred, fading to clear at the opposite one. @default "top" */
  edge?: ProgressiveBlurEdge;
  /** Blur strength at the blurred edge, 0–100. @default the library's own (50). */
  intensity?: number;
  /**
   * Colour washed over the blur, rising to full at the blurred edge — pass
   * `"transparent"` to turn it off (e.g. behind a `ScreenLayoutConfig.background`
   * texture, so the material doesn't paint an unwanted flat tint over it).
   * Omit to let the library match the real backdrop colour automatically.
   */
  tintColor?: string;
  /**
   * Overrides the theme-matched material. @default `systemUltraThinMaterialLight`/
   * `systemUltraThinMaterialDark`, picked from the app's own theme mode
   * (`useThemeMode()`), not the system's — same reasoning as
   * `ScreenHeaderGradient`'s own former doc comment: the material's own
   * default follows the system, so a dark app theme on a light phone would
   * otherwise draw light glass over dark content.
   */
  tint?: BlurTint;
  /**
   * Forces full blur strength regardless of the scroll view found behind
   * this view — bypasses both the scroll-position coverage fade and the
   * scroll-speed fallback swap. For a fixed legibility blur rather than
   * this component's own default scroll-reveal behavior, e.g. inside
   * `react-native-collapsible-tab-view`'s `Tabs.ScrollView`/`FlashList`/
   * `FlatList`, whose own `contentInset`/`contentOffset` pairing makes the
   * scroll-position reading 0 at rest regardless of genuine scroll (see
   * screen-layout-tabs.tsx's own top-edge usage).
   * @default false
   */
  alwaysVisible?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function ProgressBlurView({
  edge = "top",
  intensity,
  tintColor,
  tint,
  alwaysVisible,
  style,
}: ProgressBlurViewProps) {
  const { mode } = useThemeMode();
  const focused = useIsFocused();
  const resolvedTint: BlurTint =
    tint ??
    (mode === "dark"
      ? "systemUltraThinMaterialDark"
      : "systemUltraThinMaterialLight");

  if (!focused) return null;

  return (
    <ProgressiveBlurView
      edge={edge}
      tint={resolvedTint}
      intensity={intensity}
      tintColor={tintColor}
      alwaysVisible={alwaysVisible}
      style={[{ pointerEvents: "none" }, style]}
    />
  );
}
