import {
  useEffect,
  isValidElement,
  createElement,
  type ComponentType,
} from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { FlashList, type FlashListProps } from "@shopify/flash-list";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useDraftsStore } from "@/store/drafts-store";
import { duration } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useDesignToken } from "@/hooks/use-theme-size";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";

type Props<T> = Omit<
  FlashListProps<T>,
  "contentContainerStyle" | "ListHeaderComponentStyle"
>;

export type ScreenLayoutFlashListProps<T> = Props<T> & {
  ListHeaderComponent?: React.ReactNode;
  showBg?: boolean;
};

export function ScreenLayoutFlashList<T>({
  ListHeaderComponent,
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
  // or PILL_MARGIN if that's ever larger. Mirrors screen-layout-flashlist.tsx.
  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

  const header =
    ListHeaderComponent == null
      ? null
      : isValidElement(ListHeaderComponent)
        ? ListHeaderComponent
        : createElement(ListHeaderComponent as ComponentType);

  return (
    <Animated.View style={wrapStyle}>
      {header}
      <FlashList
        {...(props as any)}
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: md && 16,
          backgroundColor: (md || showBg) && cardBgColor,
          borderRadius: radius,
          paddingBottom,
        }}
      />
    </Animated.View>
  );
}
