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
import { duration } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useDesignToken } from "@/hooks/use-theme-size";

type ScreenLayoutFlashListProps<T> = Omit<
  FlashListProps<T>,
  "contentContainerStyle" | "ListHeaderComponentStyle"
>;

export function ScreenLayoutFlashList<T>({
  ListHeaderComponent,
  ...props
}: ScreenLayoutFlashListProps<T>) {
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
          backgroundColor: md && cardBgColor,
          borderRadius: radius,
          paddingBottom: !md && 84,
        }}
      />
    </Animated.View>
  );
}
