import React, { forwardRef } from "react";
import { StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import type { BlurTint } from "expo-blur";
import {
  GlassStyle,
  GlassView,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { useColorScheme } from "@/hooks/use-color-scheme";

export interface AdaptiveViewProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  blurIntensity?: number;
  opacity?: number;
  activate?: boolean;
  intensity?: number;
  blurTint?: BlurTint | "default" | "light" | "dark";
  glassEffect?: GlassStyle | "clear" | "regular" | "none";
  children?: React.ReactNode;
  disableGlassEffect?: boolean;
}

/**
 * A wrapper around the BlurView and GlassView components that provides a
 * more flexible API for controlling the blur effect and glass effect.
 *
 * Use this component for adaptive backgrounds that can change based on the
 * user's color scheme or other conditions.
 *
 * GlassView is only available on iOS 26+ and will default to BlurView on
 * older versions if activated. Consider deactivating for android for expo SDKs
 * below 55 as BlurView is not stable on older versions.
 *
 * @example
 * import { AdaptiveView } from "@/components/ui/adaptive-view";
 *
 * export default function MyComponent() {
 *   return (
 *     <AdaptiveView
 *       blurTint="dark"
 *       glassEffect="regular"
 *       activate={isDarkMode}
 *     >
 *       <View style={{ flex: 1 }}>
 *         <Text>Hello, world!</Text>
 *       </View>
 *     </AdaptiveView>
 *   );
 * }
 *
 **/
export const AdaptiveView = forwardRef<View, AdaptiveViewProps>(
  (
    {
      className,
      style,
      blurIntensity = 50,
      activate = true,
      intensity = 50,
      opacity = 0,
      blurTint = "default",
      glassEffect = "clear",
      disableGlassEffect = true,
      children,
      ...props
    },
    ref,
  ) => {
    const colorScheme = useColorScheme() ?? "light";
    const defaultTint = colorScheme === "dark" ? "dark" : "light";
    const tint: BlurTint = blurTint !== "default" ? blurTint : defaultTint;
    const defaultOpacity = activate ? 1 : 0.5;

    const styles = StyleSheet.create({
      container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        opacity: opacity > 0 ? opacity : defaultOpacity,
      },
    });
    if (isLiquidGlassAvailable() && activate && !disableGlassEffect) {
      return (
        <View
          ref={ref}
          className={className}
          style={StyleSheet.flatten([style, styles.container])}
          {...props}
        >
          <GlassView glassEffectStyle={glassEffect} />
          {children}
        </View>
      );
    } else if (activate) {
      return (
        <BlurView
          ref={ref as React.Ref<BlurView>}
          className={className}
          style={StyleSheet.flatten([style, styles.container])}
          intensity={blurIntensity}
          tint={tint}
          {...props}
        >
          {children}
        </BlurView>
      );
    }
    return (
      <View
        ref={ref}
        className={className}
        style={StyleSheet.flatten([style, styles.container])}
        {...props}
      >
        {children}
      </View>
    );
  },
);
