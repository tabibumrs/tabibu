/**
 * Glass — the native iOS 26+ "Liquid Glass" material for floating controls.
 * Falls back to `fallbackClassName` (a real, standalone surface) on older
 * iOS, Android, web, and when Reduce Transparency is on — never a drawn
 * approximation. Below iOS 26 and on web only, a real `expo-blur` BlurView
 * fills in instead of the fallback (skipped on Android: BlurView is
 * unreliable there).
 *
 * The material renders as a non-interactive layer behind `children`, not
 * the box itself — except with `interactive`, where the platform can only
 * track touches landing inside the glass view, so the material becomes the
 * box and children are hosted inside it.
 *
 * Never animate `opacity` to 0 on the material or anything above it: it
 * stops rendering and does not come back when opacity returns — move or
 * unmount it instead.
 */
import { forwardRef, type ComponentType, type ReactNode } from "react";
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { useThemeMode } from "@/hooks/use-theme";
import { cn } from "@/lib/cn";
import { useReduceTransparency } from "@/components/ui/scrim";

/** How the material treats what is behind it. */
export type GlassVariant = "regular" | "clear";

/**
 * Corner radius in points — one number for all four, a top/bottom pair (for
 * an edge docked to the screen, like a bottom sheet), or all four corners
 * individually (physical corners, not logical — RN has no logical-radius
 * style; see `drawer.tsx`'s `physical`).
 */
export type GlassRadius =
  | number
  | { top?: number; bottom?: number }
  | {
      topLeft?: number;
      topRight?: number;
      bottomLeft?: number;
      bottomRight?: number;
    };

function shapeOf(radius: GlassRadius | undefined) {
  if (radius === undefined) return null;
  if (typeof radius === "number") return { borderRadius: radius };
  // Both object forms have only optional keys, so `in` can't tell them
  // apart — read both shapes off one loosely-typed view instead; a corner
  // wins over its matching side, which defaults to 0.
  const r = radius as {
    top?: number;
    bottom?: number;
    topLeft?: number;
    topRight?: number;
    bottomLeft?: number;
    bottomRight?: number;
  };
  return {
    borderTopLeftRadius: r.topLeft ?? r.top ?? 0,
    borderTopRightRadius: r.topRight ?? r.top ?? 0,
    borderBottomLeftRadius: r.bottomLeft ?? r.bottom ?? 0,
    borderBottomRightRadius: r.bottomRight ?? r.bottom ?? 0,
  };
}

interface GlassViewProps extends ViewProps {
  glassEffectStyle?: GlassVariant | "none";
  tintColor?: string;
  isInteractive?: boolean;
  colorScheme?: "auto" | "light" | "dark";
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

interface GlassContainerViewProps extends ViewProps {
  spacing?: number;
  ref?: React.Ref<View>;
}

interface GlassModule {
  GlassView: ComponentType<GlassViewProps>;
  GlassContainer: ComponentType<GlassContainerViewProps>;
}

/**
 * `expo-glass-effect`, or null when the material cannot be drawn here.
 * Resolved once at module load behind three gates: the package may not be
 * installed, the API may be missing from some iOS 26 builds (crashes if
 * called), or the design may not be compiled in — none of which can change
 * while the process is alive.
 */
const glassModule: GlassModule | null = (() => {
  if (Platform.OS !== "ios") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-glass-effect");
    if (
      typeof mod?.isGlassEffectAPIAvailable === "function" &&
      !mod.isGlassEffectAPIAvailable()
    ) {
      return null;
    }
    if (
      typeof mod?.isLiquidGlassAvailable === "function" &&
      !mod.isLiquidGlassAvailable()
    ) {
      return null;
    }
    return mod?.GlassView ? (mod as GlassModule) : null;
  } catch {
    return null;
  }
})();

const GlassView = glassModule?.GlassView ?? null;
const GlassContainerView = glassModule?.GlassContainer ?? null;

/**
 * True when the real material can be drawn — for a caller that wants to know
 * before it commits to a look. It says nothing about Reduce Transparency, which
 * is a live preference and belongs to the hook.
 */
export const hasGlass = GlassView !== null;

type BlurTint = "light" | "dark" | "default" | "systemMaterial";

interface BlurViewProps {
  intensity?: number;
  tint?: BlurTint;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  pointerEvents?: ViewProps["pointerEvents"];
}

/**
 * `expo-blur`'s `BlurView`, or null when it is not installed. Resolved once
 * at module load — the same lazy, cached shape as `GlassView` above, and the
 * identical pattern `components/ui/scrim` already uses for the same package.
 */
const BlurView: ComponentType<BlurViewProps> | null = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-blur");
    return (mod?.BlurView as ComponentType<BlurViewProps>) ?? null;
  } catch {
    return null;
  }
})();

/** Blur strength for the middle tier, 0–100 — a system-chrome-like frost. */
const BLUR_INTENSITY = 80;

/**
 * Whether the material will actually be drawn right now (API present and
 * Reduce Transparency off) — for a component that changes shape around the
 * material, so it never strips a fill/border without the glass to replace it.
 */
export function useGlassMaterial(): boolean {
  const reduceTransparency = useReduceTransparency();
  // Not knowing yet counts as "do not draw it": the material arriving a frame
  // late is invisible, and one flashing at somebody who opted out is not.
  return hasGlass && reduceTransparency === false;
}

export interface GlassProps extends ViewProps {
  /**
   * How much of what is behind shows through. `regular` is the everyday
   * material; `clear` is thinner, for something over its own artwork.
   */
  variant?: GlassVariant;
  /** Tints the material — or, where only the blur/fallback surface can be
   * drawn, lays this colour over it. Takes a colour, not a token name. */
  tint?: string;
  /**
   * Corner radius in points. The material rounds itself to this, so give it
   * the same shape the container is drawn with — clipping a square material
   * to a rounded parent throws away the lit edge that makes it read as glass.
   */
  radius?: GlassRadius;
  /**
   * Makes the material itself the button — it brightens/swells under touch
   * like the platform's own controls. The platform only tracks touches
   * landing inside the glass view, so content is hosted inside it rather
   * than above it (a child pressable still gets its press).
   */
  interactive?: boolean;
  /** Applied only when the material cannot be drawn. Give it a real surface. */
  fallbackClassName?: string;
  className?: string;
  /**
   * Always draw `fallbackClassName` even where the real material (or its
   * blur fallback) could be drawn — an escape hatch for a surface fighting
   * an upstream `expo-glass-effect`/`expo-blur` bug, or one that wants no
   * translucency at all on a given platform.
   */
  disabled?: boolean;
  hideBorder?: boolean;
  blurIntensity?: number;
}

export function Glass({
  variant = "regular",
  tint,
  radius,
  interactive = false,
  fallbackClassName = "bg-card",
  className,
  children,
  style,
  disabled = false,
  hideBorder = false,
  ...props
}: GlassProps) {
  /*
   * Drives the material's appearance from the app's theme, not the phone's —
   * the material's own default follows the system, so a dark app theme on a
   * light phone would otherwise draw light glass over dark content.
   */
  const { mode } = useThemeMode();
  const reduceTransparency = useReduceTransparency();
  const material = useGlassMaterial() && !disabled;
  const blurIntensity = props.blurIntensity ?? BLUR_INTENSITY;
  /*
   * Reduce Transparency applies to the blur too, since it's still a
   * translucency effect — and so does `disabled`, per its own doc comment:
   * a surface with it on gets `fallbackClassName`, full stop, never a blur
   * standing in for the material it was turned off to avoid.
   */
  const blurEnabled =
    !material &&
    !disabled &&
    BlurView !== null &&
    Platform.OS !== "android" &&
    reduceTransparency === false;
  const shape = shapeOf(radius);

  /*
   * Interactive: the material is the box, not a layer in it, since the
   * platform only tracks touches landing inside the glass view — content is
   * hosted inside it, in normal flow. Classes and style both go on an inner
   * view too (not just the outer native one, which isn't otherwise
   * styleable) — a caller's `style` carries real layout for `children`
   * (width, alignItems, ...), and the outer's Yoga node has only this one
   * child either way, so applying it to both is safe.
   */
  if (material && GlassView && interactive) {
    return (
      <GlassView
        glassEffectStyle={variant}
        tintColor={tint}
        isInteractive
        colorScheme={mode}
        style={[shape, style]}
        {...props}
      >
        <View className={className} style={style}>
          {children}
        </View>
      </GlassView>
    );
  }

  return (
    <View
      className={cn(
        "overflow-hidden",
        material || blurEnabled ? null : fallbackClassName,
        blurEnabled && !material && !hideBorder && "border border-border/50",
        className,
      )}
      style={[shape, style]}
      {...props}
    >
      {material && GlassView ? (
        <GlassView
          glassEffectStyle={variant}
          tintColor={tint}
          colorScheme={mode}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, shape]}
        />
      ) : blurEnabled && BlurView ? (
        <BlurView
          intensity={blurIntensity}
          tint={mode === "dark" ? "dark" : "light"}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, shape]}
        />
      ) : null}
      {/*
       * `tint` without the material: GlassView takes it natively, but the
       * blur and fallback surfaces have no tint of their own — so it's laid
       * over them as a colour layer instead of being silently dropped.
       */}
      {tint && !material ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, shape, { backgroundColor: tint }]}
        />
      ) : null}
      {children}
    </View>
  );
}

Glass.displayName = "Glass";

export interface GlassContainerProps extends ViewProps {
  /**
   * How close two pieces of glass have to be before they merge, in points.
   * Inside it their edges flow into one another; a piece moving past
   * another blends with it and pulls free as it leaves.
   */
  spacing?: number;
  className?: string;
}

/**
 * Lets glass pieces within `spacing` of each other merge into one shape
 * instead of staying separate objects — a plain `View` when the material
 * isn't drawn, so it can be written unconditionally.
 */
export const GlassContainer = forwardRef<View, GlassContainerProps>(
  ({ spacing, className, style, children, ...props }, ref) => {
    const material = useGlassMaterial();
    if (material && GlassContainerView) {
      // The native container is not a styled view — style is applied to
      // both: the outer needs it to size correctly in its own parent, the
      // inner needs it to lay out `children` (flexDirection, gap, etc.),
      // since the outer's Yoga node has only this one child either way.
      return (
        <GlassContainerView
          ref={ref}
          spacing={spacing}
          style={style}
          {...props}
        >
          <View className={className} style={style}>
            {children}
          </View>
        </GlassContainerView>
      );
    }
    return (
      <View ref={ref} className={className} style={style} {...props}>
        {children}
      </View>
    );
  },
);

GlassContainer.displayName = "GlassContainer";
