import { useEffect, type ReactNode } from "react";
import { RefreshControl, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs } from "react-native-collapsible-tab-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useDraftsStore } from "@/store/drafts-store";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { duration } from "@/components/ui/animate";

interface ScreenLayoutScrollViewProps {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * Pull-to-refresh — only meaningful here (not on a nested list inside)
   * when this ScrollView is genuinely what owns the scroll gesture. A tab
   * that nests a `scrollEnabled={false}` list (e.g. VitalsTab's summary
   * card + DataFlashList) must wire refresh here, not on that inner list,
   * since a disabled-scroll list never receives the pull gesture at all.
   */
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function ScreenLayoutScrollView({
  children,
  contentStyle,
  refreshing,
  onRefresh,
}: ScreenLayoutScrollViewProps) {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const totalCount = useDraftsStore((s) => s.totalCount);
  const targetPaddingLeft = md ? (pinned ? 260 : 72) : 0;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);

  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

  const animatedStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
    paddingRight: 16,
    paddingTop: 16,
    paddingBottom: md ? 84 : paddingBottom,
  }));

  return (
    <Tabs.ScrollView
      style={{ paddingLeft: md ? 32 : 16 }}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} />
        ) : undefined
      }
    >
      <Animated.View style={[animatedStyle, contentStyle]}>
        {children}
      </Animated.View>
    </Tabs.ScrollView>
  );
}
