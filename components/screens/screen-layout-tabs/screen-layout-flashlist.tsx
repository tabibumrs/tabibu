import { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs } from "react-native-collapsible-tab-view";
import type { FlashListProps } from "@shopify/flash-list";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useDraftsStore } from "@/store/drafts-store";
import { duration } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useDesignToken } from "@/hooks/use-theme-size";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";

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
};

export function ScreenLayoutFlashList<T>({
  showBg = false,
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

  // 84 baseline clears the mobile tab bar; when the draft pill is also
  // showing (totalCount > 0), add further clearance for it — at least 84px,
  // or PILL_MARGIN if that's ever larger.
  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

  return (
    <Animated.View style={wrapStyle}>
      <Tabs.FlashList
        {...(props as any)}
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
