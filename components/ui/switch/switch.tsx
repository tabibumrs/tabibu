import React from "react";
import { View, Switch as RNSwitch } from "react-native";
import { cn } from "@/lib/utils";

export interface SwitchProps extends React.ComponentPropsWithoutRef<
  typeof RNSwitch
> {
  className?: string;
  /** react-native-web only: thumb color when value=true. */
  activeThumbColor?: string;
}

export function Switch({ className, value, ...props }: SwitchProps) {
  return (
    <View className={cn("", className)}>
      <RNSwitch
        value={value}
        thumbColorClassName="accent-white"
        activeThumbColor={"#fff"}
        trackColorOnClassName="accent-primary"
        trackColorOffClassName="accent-gray-300 dark:accent-gray-700"
        accessibilityRole="switch"
        {...props}
      />
    </View>
  );
}
