import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable } from "react-native";

export interface HapticPressableProps
  extends React.ComponentPropsWithoutRef<typeof Pressable> {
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
}

// forwardRef matters beyond the usual "ref access" case: anything using this
// as a Radix asChild target (e.g. Popover's trigger) needs a real ref to the
// underlying pressable so Popper can measure it for positioning — a plain
// function component here silently drops that ref instead of forwarding it.
export const HapticPressable = React.forwardRef<
  React.ComponentRef<typeof Pressable>,
  HapticPressableProps
>(function HapticPressable({ hapticsDisabled = true, ...props }, ref) {
  return (
    <Pressable
      ref={ref}
      {...props}
      onPressIn={(ev) => {
        if (!hapticsDisabled && process.env.EXPO_OS === "ios") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        props.onPressIn?.(ev);
      }}
    />
  );
});
