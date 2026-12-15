/**
 * ProgressBlurView — web fallback. `expo-backdrop`'s `ProgressiveBlurView`
 * has no web build (it throws there — see its README's Platforms section).
 *
 * This does NOT go through `expo-blur`'s `<BlurView>`: that component
 * computes its own translucent "material" background colour internally
 * (`getBackgroundColor`, not part of its public API) with no `tintColor`
 * prop to override or suppress it — passing `tintColor="transparent"` to it
 * is silently dropped. That broke `ScreenHeaderGradient`'s whole contract
 * ("always a pure blur, never a tint wash") on web specifically: over a
 * `ScreenLayoutConfig.background` texture, the ignored wash painted a flat,
 * mostly-opaque dark band instead of a blur of the texture showing through
 * — confirmed visually wrong, see conversation.
 *
 * Instead: the same `backdropFilter`/`-webkit-backdrop-filter` CSS
 * `expo-blur`'s web `BlurView` itself uses under the hood (confirmed by
 * reading its source — a plain `View` with `backdropFilter` in its style),
 * applied directly so `tintColor` actually reaches the screen, masked by a
 * CSS `mask-image`/`-webkit-mask-image` linear-gradient for the edge fade
 * (not `@react-native-masked-view/masked-view` — its web shim drops the
 * real child per React's own `createElement` semantics; see git history).
 */
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import { useThemeMode } from "@/hooks/use-theme";
import type { ProgressiveBlurEdge, BlurTint } from "expo-backdrop";

export interface ProgressBlurViewProps {
  /** Which edge is fully blurred, fading to clear at the opposite one. @default "top" */
  edge?: ProgressiveBlurEdge;
  /** Blur strength at the blurred edge, 0–100. @default 50 */
  intensity?: number;
  /**
   * Colour washed over the blur — pass `"transparent"` for a pure blur with
   * no wash at all (e.g. behind a `ScreenLayoutConfig.background` texture).
   * Omit to fall back to a material-matched wash (see `TINT_TO_WASH`).
   */
  tintColor?: string;
  /** Overrides the theme-matched material. @default matches `useThemeMode()`,
   * not the system's — same reasoning as the native variant. */
  tint?: BlurTint;
  /** No-op here — this implementation never had the native variant's
   * scroll-dependent coverage fade to begin with (see this file's own doc
   * comment), so there's nothing to bypass. Accepted only so callers can
   * pass the same props as the native variant without a platform branch. */
  alwaysVisible?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** CSS gradient direction so the mask is opaque at `edge` and fades out
 * toward the opposite one — e.g. "top" reads "to bottom" (opaque end sits
 * at the start of that direction, the top). */
const EDGE_TO_CSS_DIRECTION: Record<ProgressiveBlurEdge, string> = {
  top: "to bottom",
  bottom: "to top",
  left: "to right",
  right: "to left",
};

/**
 * Mirrors `expo-blur`'s own tint->colour mapping (`getBackgroundColor`,
 * not publicly exported) for the materials this app actually resolves to,
 * as `[r, g, b, alpha at intensity 100]` — alpha scales by `intensity/100`
 * same as the original, so the fallback wash (no explicit `tintColor`)
 * still reads as the same material at any intensity.
 */
const TINT_TO_WASH: Partial<
  Record<BlurTint, readonly [number, number, number, number]>
> = {
  systemUltraThinMaterialDark: [37, 37, 37, 0.55],
  systemUltraThinMaterialLight: [249, 249, 249, 0.78],
};

export function ProgressBlurView({
  edge = "top",
  intensity = 50,
  tintColor,
  tint,
  style,
}: ProgressBlurViewProps) {
  const { mode } = useThemeMode();
  const resolvedTint: BlurTint =
    tint ??
    (mode === "dark"
      ? "systemUltraThinMaterialDark"
      : "systemUltraThinMaterialLight");
  const maskImage = `linear-gradient(${EDGE_TO_CSS_DIRECTION[edge]}, white 0%, white 40%, transparent 100%)`;
  // No vibrancy boost over a caller's own textured backdrop (`tintColor:
  // "transparent"`, e.g. the person screen's gradient) — 180% saturation
  // there turns the blurred strip into a visibly brighter band.
  const saturation = tintColor === "transparent" ? 100 : 180;
  const blur = `saturate(${saturation}%) blur(${Math.min(intensity, 100) * 0.2}px)`;
  const [r, g, b, baseAlpha] = TINT_TO_WASH[resolvedTint] ?? [0, 0, 0, 0];
  const wash =
    tintColor ?? `rgba(${r},${g},${b},${(intensity / 100) * baseAlpha})`;

  return (
    <View
      pointerEvents="none"
      style={[
        style,
        {
          backgroundColor: wash,
          backdropFilter: blur,
          WebkitBackdropFilter: blur,
          maskImage,
          WebkitMaskImage: maskImage,
        } as StyleProp<ViewStyle>,
      ]}
    />
  );
}
