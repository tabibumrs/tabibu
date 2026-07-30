import React, { useEffect } from "react";
import { View, Pressable, Modal } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { springs, duration } from "../animate";
import { cn } from "@/lib/utils";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "left" | "right";
  /** @default 288 */
  width?: number;
  children: React.ReactNode;
}

export function Drawer({
  open,
  onOpenChange,
  side = "left",
  width = 288,
  children,
}: DrawerProps) {
  const translate = useSharedValue(
    side === "left" ? -(width + 20) : width + 20,
  );
  const opacity = useSharedValue(0);

  useEffect(() => {
    translate.value = open
      ? withSpring(0, springs.snappy)
      : withTiming(side === "left" ? -(width + 20) : width + 20, {
          duration: duration.normal,
        });
    opacity.value = withTiming(open ? 0.5 : 0, { duration: duration.normal });
  }, [open, side, width, translate, opacity]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const drawerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translate.value }],
  }));

  const close = () => onOpenChange(false);

  return (
    <Modal
      visible={open}
      transparent
      animationType="none"
      onRequestClose={close}
    >
      <Pressable
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        onPress={close}
        accessible={false}
      >
        <Animated.View
          style={[{ flex: 1, backgroundColor: "#000000" }, overlayStyle]}
        />
      </Pressable>
      <Animated.View
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            width,
            ...(side === "left" ? { left: 0 } : { right: 0 }),
          },
          drawerStyle,
        ]}
      >
        <View
          className={cn(
            "flex-1 bg-card",
            side === "left"
              ? "border-r border-border"
              : "border-l border-border",
          )}
          accessibilityRole="menu"
        >
          {children}
        </View>
      </Animated.View>
    </Modal>
  );
}

export interface DrawerContentProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  children?: React.ReactNode;
}

export function DrawerContent({ className, ...props }: DrawerContentProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      className={cn("flex-1 p-4", className)}
      {...props}
      style={{ paddingTop: insets.top }}
    />
  );
}
