import { PlatformPressable } from "@react-navigation/elements";
import * as Haptics from "expo-haptics";
import type React from "react";

export type PlatformPressableProps = React.ComponentPropsWithoutRef<
  typeof PlatformPressable
>;

export function HapticPressable(props: PlatformPressableProps) {
  return (
    <PlatformPressable
      {...props}
      onPressIn={(ev) => {
        if (process.env.EXPO_OS === "ios") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        props.onPressIn?.(ev);
      }}
    />
  );
}
