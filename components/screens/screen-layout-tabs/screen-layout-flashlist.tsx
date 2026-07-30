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
import { duration } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useDesignToken } from "@/hooks/use-theme-size";

// paddingLeft can't be animated via contentContainerStyle, so it lives on the
// Animated.View wrapper. Render any above-list content (headers, filter pills)
// as siblings OUTSIDE this component — ListHeaderComponent in
// react-native-collapsible-tab-view is hoisted into the collapsible header area.
// paddingTop is omitted from contentContainerStyle — Tabs.FlashList auto-injects
// the header-offset paddingTop; supplying our own would override it.
type ScreenLayoutFlashListProps<T> = Omit<
  FlashListProps<T>,
  "contentContainerStyle" | "ListHeaderComponent" | "ListHeaderComponentStyle"
>;

export function ScreenLayoutFlashList<T>(props: ScreenLayoutFlashListProps<T>) {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);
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

  return (
    <Animated.View style={wrapStyle}>
      <Tabs.FlashList
        {...(props as any)}
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: md && 16,
          backgroundColor: md && cardBgColor,
          borderRadius: radius,
          paddingBottom: !md && 84,
        }}
      />
    </Animated.View>
  );
}
