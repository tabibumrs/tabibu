import { useEffect, useId } from "react";
import { RefreshControl } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs, useCurrentTabScrollY } from "react-native-collapsible-tab-view";
import type { FlashListProps } from "@shopify/flash-list";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useDraftsStore } from "@/store/drafts-store";
import { duration } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useDesignToken } from "@/hooks/use-theme-size";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { reportPullProgress } from "@/components/ui/morphing-activity-indicator/pull-progress";

// paddingLeft can't be animated via contentContainerStyle, so it lives on the
// Animated.View wrapper. Render any above-list content (headers, filter pills)
// as siblings OUTSIDE this component — ListHeaderComponent in
// react-native-collapsible-tab-view is hoisted into the collapsible header area.
// paddingTop is omitted from contentContainerStyle — Tabs.FlashList auto-injects
// the header-offset paddingTop; supplying our own would override it.
type Props<T> = Omit<
  FlashListProps<T>,
  "contentContainerStyle" | "ListHeaderComponent" | "ListHeaderComponentStyle"
>;

type ScreenLayoutFlashListProps<T> = Props<T> & {
  showBg?: boolean;
  /** Label shown in the global morphing indicator while `refreshing` is
   * true. @default "Refreshing" */
  refreshLabel?: string;
};

export function ScreenLayoutFlashList<T>({
  showBg = false,
  refreshLabel,
  ...props
}: ScreenLayoutFlashListProps<T>) {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const totalCount = useDraftsStore((s) => s.totalCount);
  const cardBgColor = useThemeColor("card");
  const radius = useDesignToken("--radius-lg");

  const targetPaddingLeft = md ? (pinned ? 260 : 72) : 16;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);
  const extraPaddingLeft = md ? 16 : 0;

  const wrapStyle = useAnimatedStyle(() => ({
    flex: 1,
    paddingLeft: paddingLeftSV.value + extraPaddingLeft,
    paddingRight: md ? 16 : 0,
    marginTop: 16,
  }));

  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

  const { refreshing, onRefresh } = props as {
    refreshing?: boolean;
    onRefresh?: () => void;
  };
  const operationId = useId();
  const showIndicator = useUIStore((s) => s.showRefreshOperation);
  const hideIndicator = useUIStore((s) => s.hideRefreshOperation);
  useEffect(() => {
    if (refreshing) showIndicator(operationId, refreshLabel);
    else hideIndicator(operationId);
  }, [refreshing, refreshLabel, operationId, showIndicator, hideIndicator]);
  useEffect(
    () => () => hideIndicator(operationId),
    [operationId, hideIndicator],
  );

  // The continuous half of the picture, alongside the discrete
  // refreshing/onRefresh above — see pull-progress.ts's own comment. Reads
  // the same live scroll position react-native-collapsible-tab-view's own
  // internal handler already tracks for the collapsible header, rather than
  // attaching a second onScroll (Tabs.FlashList doesn't accept one — it
  // owns that prop itself) — this hook is the library's own public window
  // onto that same shared value.
  const scrollY = useCurrentTabScrollY();
  const hasRefresh = !!onRefresh;
  useAnimatedReaction(
    () => (hasRefresh ? scrollY.value : 0),
    (y) => reportPullProgress(y),
  );

  return (
    <Animated.View style={wrapStyle}>
      <Tabs.FlashList
        {...(props as any)}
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
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: md && 16,
          backgroundColor: (md || showBg) && cardBgColor,
          borderRadius: radius,
          paddingBottom: paddingBottom,
        }}
      />
    </Animated.View>
  );
}
