import { useEffect, type ReactNode } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs } from "react-native-collapsible-tab-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";

interface ScreenLayoutScrollViewProps {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

export function ScreenLayoutScrollView({
  children,
  contentStyle,
}: ScreenLayoutScrollViewProps) {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);

  const targetPaddingLeft = md ? (pinned ? 260 : 72) : 0;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);

  const animatedStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
    paddingRight: 16,
    paddingTop: 16,
    paddingBottom: md ? 16 : 112,
  }));

  return (
    <Tabs.ScrollView style={{ paddingLeft: md ? 32 : 16 }}>
      <Animated.View style={[animatedStyle, contentStyle]}>
        {children}
      </Animated.View>
    </Tabs.ScrollView>
  );
}
