import { useEffect, type ReactNode } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  ScrollView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useDraftsStore } from "@/store/drafts-store";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { duration } from "@/components/ui/animate";
import { useScreenLayout } from "@/components/screens/screen-layout/screen-layout-context";

interface ScreenLayoutScrollViewProps {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** No pull-to-refresh gesture on web — accepted only so callers can pass
   * the same props as the native variant without a platform branch; the
   * "Refresh" header action (see patients screens) is web's equivalent. */
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function ScreenLayoutScrollView({
  children,
  contentStyle,
}: ScreenLayoutScrollViewProps) {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const { ignoreSidebarInset, scrollY, contentInsetTop = 0 } =
    useScreenLayout();
  const totalCount = useDraftsStore((s) => s.totalCount);

  const targetPaddingLeft = ignoreSidebarInset
    ? 0
    : md
      ? pinned
        ? 260
        : 72
      : 0;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);

  const animatedStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
    paddingRight: md ? 32 : 16,
    // Under web tabs' header overlay, content starts below its expanded
    // height and scrolls up beneath it.
    paddingTop: 16 + contentInsetTop,
    paddingBottom: md ? 16 : 92,
  }));

  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

  return (
    <ScrollView
      style={{ flex: 1, paddingLeft: md ? 32 : 16, paddingBottom }}
      // Drives web tabs' header collapse (screen-layout-tabs.web.tsx).
      scrollEventThrottle={16}
      onScroll={
        scrollY
          ? (e: NativeSyntheticEvent<NativeScrollEvent>) => {
              scrollY.value = e.nativeEvent.contentOffset.y;
            }
          : undefined
      }
    >
      <Animated.View style={[animatedStyle, contentStyle]}>
        {children}
      </Animated.View>
    </ScrollView>
  );
}
