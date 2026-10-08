import { useContext, useEffect, useId, type ReactNode } from "react";
import {
  RefreshControl,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs, useCurrentTabScrollY } from "react-native-collapsible-tab-view";
import { FlashList, type FlashListProps } from "@shopify/flash-list";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useDraftsStore } from "@/store/drafts-store";
import { duration } from "@/components/ui/animate";
import { useDesignToken } from "@/hooks/use-theme-size";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { reportPullProgress } from "@/components/ui/morphing-activity-indicator/pull-progress";
import { useScreenLayout } from "@/components/screens/screen-layout/screen-layout-context";
import {
  ParallaxScrollViewContext,
  type ParallaxScrollViewContextValue,
} from "@/components/ui/parallax-scroll-view/context";

// paddingLeft can't be animated via contentContainerStyle, so it lives on the
// Animated.View wrapper. Render any above-list content (headers, filter pills)
// as siblings OUTSIDE this component — ListHeaderComponent in
// react-native-collapsible-tab-view is hoisted into the collapsible header area.
// `contentContainerStyle` itself is also a dead prop on @shopify/flash-list v2 —
// it's only typed (inherited from ScrollViewProps), never actually read by v2's
// own JS-only rendering (confirmed: not referenced anywhere in its dist code).
// Tabs.FlashList (a different component, react-native-collapsible-tab-view's own)
// auto-injects the header-offset via its own mechanism, unrelated to this. The
// standalone branch (no Tabs.Container ancestor) has no such auto-injection and
// uses a real `ListHeaderComponent` spacer instead (see StandaloneFlashList below)
// — the only thing that genuinely pushes the first item down.
type Props<T> = Omit<
  FlashListProps<T>,
  "contentContainerStyle" | "ListHeaderComponent" | "ListHeaderComponentStyle"
>;

type ScreenLayoutFlashListProps<T> = Props<T> & {
  showBg?: boolean;
  refreshLabel?: string;
  wrapperClass?: string;
};

interface Chrome {
  md: boolean;
  radius: number;
  wrapStyle: ReturnType<typeof useAnimatedStyle<ViewStyle>>;
  paddingBottom: number;
}

function useFlashListChrome(
  refreshing: boolean | undefined,
  refreshLabel: string | undefined,
): Chrome {
  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const { ignoreSidebarInset } = useScreenLayout();
  const totalCount = useDraftsStore((s) => s.totalCount);
  const radius = useDesignToken("--radius-lg");

  const targetPaddingLeft = ignoreSidebarInset
    ? 16
    : md
      ? pinned
        ? 260
        : 72
      : 16;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);
  const extraPaddingLeft = md ? 16 : 0;

  const wrapStyle = useAnimatedStyle<ViewStyle>(() => ({
    flex: 1,
    paddingLeft: paddingLeftSV.value + extraPaddingLeft,
    paddingRight: md ? 16 : 0,
    marginTop: 16,
  }));

  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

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

  return { md, radius, wrapStyle, paddingBottom };
}

function useRefreshControl(
  refreshing: boolean | undefined,
  onRefresh: (() => void) | undefined,
): ReactNode {
  return onRefresh ? (
    <RefreshControl
      refreshing={!!refreshing}
      onRefresh={onRefresh}
      tintColor="transparent"
      colors={["transparent"]}
      style={{ backgroundColor: "transparent" }}
    />
  ) : undefined;
}

/**
 * Renders a plain, Tailwind-agnostic scrollable list matching ScreenLayout's
 * chrome (padding, sidebar-inset awareness, pull-to-refresh reporting,
 * header-collapse sync). Branches on whether it's mounted inside a
 * `ScreenLayoutTabs` (a `Tabs.Container` ancestor — the original, tabs-only
 * shape) or directly inside a plain `ScreenLayout` with `scrollable={false}`
 * (a `ParallaxScrollView` ancestor exposing its own `scrollHandler` instead —
 * see ParallaxScrollView's own doc comment for why a FlashList can't just
 * nest inside its internal ScrollView). Detected via
 * `useContext(ParallaxScrollViewContext)`, which is `null` outside a
 * provider — `ScreenLayoutTabs` never renders one (it uses `Tabs.Container`
 * instead), so its presence unambiguously means "standalone".
 */
export function ScreenLayoutFlashList<T>({
  showBg = false,
  refreshLabel,
  wrapperClass,
  ...props
}: ScreenLayoutFlashListProps<T>) {
  const parallax = useContext(ParallaxScrollViewContext);
  const { refreshing, onRefresh } = props as {
    refreshing?: boolean;
    onRefresh?: () => void;
  };
  const chrome = useFlashListChrome(refreshing, refreshLabel);
  const refreshControl = useRefreshControl(refreshing, onRefresh);

  if (parallax) {
    return (
      <StandaloneFlashList
        {...(props as any)}
        chrome={chrome}
        refreshControl={refreshControl}
        parallax={parallax}
        wrapperClass={wrapperClass}
      />
    );
  }

  return (
    <TabsFlashList
      {...(props as any)}
      chrome={chrome}
      refreshControl={refreshControl}
      wrapperClass={wrapperClass}
    />
  );
}

function TabsFlashList<T>({
  chrome,
  refreshControl,
  wrapperClass,
  ...props
}: Props<T> & {
  chrome: Chrome;
  refreshControl: ReactNode;
  wrapperClass?: string;
}) {
  const { onRefresh } = props as { onRefresh?: () => void };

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
    <Animated.View style={chrome.wrapStyle} className={wrapperClass}>
      <Tabs.FlashList
        {...(props as any)}
        refreshControl={refreshControl}
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: chrome.md && 16,
          borderRadius: chrome.radius,
          paddingBottom: chrome.paddingBottom,
        }}
      />
    </Animated.View>
  );
}

function StandaloneFlashList<T>({
  chrome,
  refreshControl,
  parallax,
  wrapperClass,
  ...props
}: Props<T> & {
  chrome: Chrome;
  refreshControl: ReactNode;
  parallax: ParallaxScrollViewContextValue;
  wrapperClass?: string;
}) {
  const { onRefresh } = props as { onRefresh?: () => void };

  // A plain (non-worklet) callback, not useAnimatedScrollHandler — a handler
  // built by that hook is a native "WorkletEventHandler" object tied to the
  // component that created it; forwarding it across a component boundary
  // (as a context field, then into another `Animated.createAnimatedComponent`
  // list) crashes with "[Worklets] Cannot copy value of type
  // `WorkletEventHandlerNative`" once Reanimated tries to diff/copy it for
  // that unrelated component's own props. Assigning `scrollY.value` directly
  // from a plain JS callback is the fully-supported way to drive a SharedValue
  // from outside the component that owns it — same UI outcome (the header
  // collapse reads `progress`, itself derived from this same `scrollY`), just
  // bridged from the JS thread each scroll event instead of the UI thread.
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    parallax.scrollY.value = e.nativeEvent.contentOffset.y;
    if (onRefresh) reportPullProgress(e.nativeEvent.contentOffset.y);
  };

  return (
    <Animated.View style={chrome.wrapStyle} className={wrapperClass}>
      <FlashList
        {...(props as any)}
        refreshControl={refreshControl}
        ListHeaderComponent={() => (
          <View style={{ height: parallax.expandedHeight }} />
        )}
        style={{ flex: 1 }}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        contentContainerStyle={{
          padding: chrome.md && 16,
          borderRadius: chrome.radius,
          paddingBottom: chrome.paddingBottom,
        }}
      />
    </Animated.View>
  );
}
