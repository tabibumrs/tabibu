import { useEffect, type ReactNode } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { ScrollView, type StyleProp, type ViewStyle } from "react-native";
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
    paddingRight: md ? 32 : 16,
    paddingTop: 16,
    paddingBottom: md ? 16 : 92,
  }));

  return (
    <ScrollView style={{ flex: 1, paddingLeft: md ? 32 : 16 }}>
      <Animated.View style={[animatedStyle, contentStyle]}>
        {children}
      </Animated.View>
    </ScrollView>
  );
}
