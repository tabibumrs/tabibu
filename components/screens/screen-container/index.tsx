import { type ReactNode, useEffect } from "react";
import { Platform, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";

interface ScreenContainerProps {
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /**
   * Skip the default mobile tab-bar bottom clearance (92 px).
   * Use when the screen owns its own pinned footer nav (e.g. register.tsx).
   */
  skipBottomPad?: boolean;
  /**
   * Set true for screens presented as native modals. On native, modals float
   * above the sidebar so left-padding would look wrong — it is suppressed.
   * On web every screen is a flat page, so the padding is kept regardless.
   */
  modal?: boolean;
}

/**
 * Lightweight wrapper for screens that don't use ScreenLayout (modals, stack
 * pushes with custom chrome). Applies the same animated sidebar left-padding
 * that ScreenLayout uses so content is never hidden under the floating sidebar
 * rail on web / tablet.
 *
 * ScreenLayout already handles this internally — only use ScreenContainer when
 * the screen manages its own header / scroll.
 */
export function ScreenContainer({
  children,
  className,
  style,
  skipBottomPad,
  modal,
}: ScreenContainerProps) {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);

  // Native modals float above the sidebar — no left padding needed.
  // On web every screen is a flat page so padding is always required.
  const applyPad = !modal || Platform.OS === "web";
  const targetPaddingLeft = applyPad ? (md ? (pinned ? 260 : 72) : 0) : 0;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);

  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);

  const animStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
  }));

  return (
    <Animated.View
      style={[
        { flex: 1, paddingBottom: skipBottomPad || md ? 0 : 92 },
        animStyle,
        style,
      ]}
      className={className}
    >
      {children}
    </Animated.View>
  );
}
