import { PlatformPressable } from "@react-navigation/elements";
import * as Haptics from "expo-haptics";
import React from "react";

export type PlatformPressableProps = React.ComponentPropsWithoutRef<
  typeof PlatformPressable
>;

// forwardRef matters beyond the usual "ref access" case: anything using this
// as a Radix asChild target (e.g. Popover's trigger) needs a real ref to the
// underlying pressable so Popper can measure it for positioning — a plain
// function component here silently drops that ref instead of forwarding it.
export const HapticPressable = React.forwardRef<
  React.ComponentRef<typeof PlatformPressable>,
  PlatformPressableProps
>(function HapticPressable(props, ref) {
  return (
    <PlatformPressable
      ref={ref}
      {...props}
      onPressIn={(ev) => {
        if (process.env.EXPO_OS === "ios") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        props.onPressIn?.(ev);
      }}
    />
  );
});
