import { useEffect, useId, type ReactNode } from "react";
import { RefreshControl, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs, useCurrentTabScrollY } from "react-native-collapsible-tab-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useDraftsStore } from "@/store/drafts-store";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { duration } from "@/components/ui/animate";
import { reportPullProgress } from "@/components/ui/morphing-activity-indicator/pull-progress";
import { useScreenLayout } from "@/components/screens/screen-layout/screen-layout-context";

interface ScreenLayoutScrollViewProps {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * Pull-to-refresh — only meaningful when this ScrollView owns the scroll
   * gesture. A tab nesting a `scrollEnabled={false}` list (e.g. VitalsTab)
   * must wire refresh here, not on that inner list, which never receives
   * the pull gesture.
   */
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Label shown in the global morphing indicator while `refreshing` is
   * true. @default "Refreshing" */
  refreshLabel?: string;
}

export function ScreenLayoutScrollView({
  children,
  contentStyle,
  refreshing,
  onRefresh,
  refreshLabel,
}: ScreenLayoutScrollViewProps) {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const { ignoreSidebarInset } = useScreenLayout();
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

  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

  const animatedStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
    paddingRight: 16,
    paddingTop: 16,
    paddingBottom: md ? 84 : paddingBottom,
  }));

  // Native RefreshControl renders underneath the collapsible header/floating
  // tab bar (see store/ui-store.ts's `operations` comment), so its own
  // spinner is invisible here — keep it wired for the real gesture, but
  // drive the global morphing-activity-indicator from the same flag instead.
  const operationId = useId();
  const showIndicator = useUIStore((s) => s.showRefreshOperation);
  const hideIndicator = useUIStore((s) => s.hideRefreshOperation);
  useEffect(() => {
    if (refreshing) showIndicator(operationId, refreshLabel);
    else hideIndicator(operationId);
  }, [refreshing, refreshLabel, operationId, showIndicator, hideIndicator]);
  useEffect(() => () => hideIndicator(operationId), [operationId, hideIndicator]);

  // Continuous half of the picture alongside refreshing/onRefresh above —
  // see pull-progress.ts. Reads the same scroll position the library's
  // header handler already tracks (Tabs.ScrollView owns onScroll itself, so
  // a second listener isn't an option).
  const scrollY = useCurrentTabScrollY();
  const hasRefresh = !!onRefresh;
  useAnimatedReaction(
    () => (hasRefresh ? scrollY.value : 0),
    (y) => reportPullProgress(y),
  );

  return (
    <Tabs.ScrollView
      style={{ paddingLeft: md ? 32 : 16 }}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor="transparent"
            colors={["transparent"]}
            style={{ backgroundColor: "transparent" }}
          />
        ) : undefined
      }
    >
      <Animated.View style={[animatedStyle, contentStyle]}>
        {children}
      </Animated.View>
    </Tabs.ScrollView>
  );
}
