import * as Haptics from "expo-haptics";
import React from "react";
import {
  Pressable,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Glass, type GlassRadius } from "@/components/ui/glass";
import { useThemeColor, type ColorToken } from "@/hooks/use-theme-color";

/**
 * `useThemeColor`, but for a token that might not be given at all — a glass
 * tint is opt-in, so nothing should resolve to some default color when the
 * caller didn't ask for one. `useThemeColor` itself always needs a real
 * token (rules of hooks: it can't be skipped when `token` is undefined), so
 * this calls it with a throwaway placeholder and discards the result rather
 * than let that placeholder read as a real default.
 */
function useOptionalThemeColor(
  token: ColorToken | undefined,
): string | undefined {
  const value = useThemeColor(token ?? "background");
  return token === undefined ? undefined : value;
}

export interface HapticPressableProps extends Omit<
  React.ComponentPropsWithoutRef<typeof Pressable>,
  "style" | "children"
> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /**
   * Mutes the tap haptic. Defaults to `true` — haptics are opt-in, not a
   * blanket default, because a tap that fires one on every press (a menu
   * item, a settings toggle, a tab switch) cheapens the signal for the
   * presses that actually matter. Pass `hapticsDisabled={false}` only on a
   * press that leads to a consequential/major change: a sign-in or submit,
   * a destructive confirm, switching the active profile — not on
   * navigation, opening a menu/sheet, or a reversible preference pick.
   *
   * Named apart from Pressable's own `disabled` (which this still forwards
   * unchanged) so the two can't be confused — this one never affects
   * whether the press itself is handled, only whether it also buzzes.
   */
  hapticsDisabled?: boolean;
  /**
   * Draws the press target as Liquid Glass (iOS 26+; a real surface
   * everywhere else — see Glass's own doc comment) instead of a plain
   * `Pressable`. Opt-in: most presses sit inside content that already has
   * its own surface, and only a standalone control — an icon button, a
   * pill — reads right as glass on its own, the way the platform's own
   * controls default to on iOS 26 (see BackButtonPill,
   * components/screens/screen-layout/screen-title.tsx).
   *
   * `style`/`className` move to the glass itself when this is on — it's
   * the thing being shaped and clipped, not the plain wrapper around it.
   */
  glass?: boolean;
  /**
   * Only meaningful with `glass` — the material itself becomes the touch
   * target and brightens/swells under it, like the platform's own controls
   * (see Glass's own `interactive`). Opt-in like `glass` itself: it changes
   * how children are hosted (inside the material rather than above it), so
   * it shouldn't happen implicitly just because `glass` is on.
   */
  interactive?: boolean;
  /**
   * Tints the glass material — a design-system color token (e.g.
   * `"primary"`, the same name as `bg-primary`), resolved through
   * `useThemeColor` and passed as Glass's own `tint`. Deliberately not a
   * solid fill: a baked-in background would replace the material instead of
   * coloring it, defeating the point of asking for glass at all. Glass
   * only; no tint (the material's own neutral default) when omitted.
   */
  backgroundColor?: ColorToken;
  /**
   * Surface drawn when the material can't be — pre-26, Android, web,
   * Reduce Transparency. Glass only.
   */
  fallbackClassName?: string;
  /** Corner radius for the glass shape. Glass only. */
  radius?: GlassRadius;
}

// forwardRef matters beyond the usual "ref access" case: anything using this
// as a Radix asChild target (e.g. Popover's trigger) needs a real ref to the
// underlying pressable so Popper can measure it for positioning — a plain
// function component here silently drops that ref instead of forwarding it.
export const HapticPressable = React.forwardRef<
  React.ComponentRef<typeof Pressable>,
  HapticPressableProps
>(function HapticPressable(
  {
    hapticsDisabled = true,
    glass = false,
    interactive = false,
    backgroundColor,
    fallbackClassName = "bg-card border border-border",
    radius,
    style,
    className,
    children,
    ...props
  },
  ref,
) {
  const tint = useOptionalThemeColor(backgroundColor);

  const onPressIn = (ev: GestureResponderEvent) => {
    if (!hapticsDisabled && process.env.EXPO_OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    props.onPressIn?.(ev);
  };

  if (!glass) {
    return (
      <Pressable
        ref={ref}
        style={style}
        className={className}
        onPressIn={onPressIn}
        {...props}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <Pressable ref={ref} {...props} onPressIn={onPressIn}>
      <Glass
        interactive={interactive}
        tint={tint}
        radius={radius}
        fallbackClassName={fallbackClassName}
        style={style}
        className={className}
      >
        {children}
      </Glass>
    </Pressable>
  );
});
