import {
  useContext,
  useEffect,
  isValidElement,
  createElement,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from "react-native";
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
import { useDesignToken } from "@/hooks/use-theme-size";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { useScreenLayout } from "@/components/screens/screen-layout/screen-layout-context";
import {
  ParallaxScrollViewContext,
  type ParallaxScrollViewContextValue,
} from "@/components/ui/parallax-scroll-view/context";

type Props<T> = Omit<
  FlashListProps<T>,
  "contentContainerStyle" | "ListHeaderComponentStyle"
>;

export type ScreenLayoutFlashListProps<T> = Props<T> & {
  ListHeaderComponent?: React.ReactNode;
  showBg?: boolean;
  wrapperClass?: string;
};

interface Chrome {
  md: boolean;
  radius: number;
  wrapStyle: ReturnType<typeof useAnimatedStyle<ViewStyle>>;
  paddingBottom: number;
}

function useFlashListChrome(): Chrome {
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

  // 84 baseline clears the mobile tab bar; when the draft pill is also
  // showing (totalCount > 0), add further clearance for it — at least 84px,
  // or PILL_MARGIN if that's ever larger. Mirrors screen-layout-flashlist.tsx.
  const paddingBottom = !md
    ? 84 + (totalCount > 0 ? Math.max(PILL_MARGIN, 60) : 0)
    : 0;

  return { md, radius, wrapStyle, paddingBottom };
}

function renderHeader(ListHeaderComponent: React.ReactNode): ReactNode {
  if (ListHeaderComponent == null) return null;
  return isValidElement(ListHeaderComponent)
    ? ListHeaderComponent
    : createElement(ListHeaderComponent as unknown as ComponentType);
}

/**
 * Branches on whether it's mounted directly inside a plain `ScreenLayout`
 * with `scrollable={false}` (a `ParallaxScrollView` ancestor — its sticky
 * header is `position: absolute`, overlapping content, same as native; see
 * ParallaxScrollView's own doc comment) versus inside `ScreenLayoutTabs`'s
 * web variant, whose header renders in normal flow and already pushes
 * content down on its own — no extra offset needed there. Detected via
 * `useContext(ParallaxScrollViewContext)`, `null` outside a provider —
 * `ScreenLayoutTabs.web.tsx` never renders one. Mirrors the native
 * implementation's own Tabs/Standalone split in screen-layout-flashlist.tsx.
 */
export function ScreenLayoutFlashList<T>({
  ListHeaderComponent,
  showBg = false,
  wrapperClass,
  ...props
}: ScreenLayoutFlashListProps<T>) {
  const parallax = useContext(ParallaxScrollViewContext);
  const chrome = useFlashListChrome();
  const header = renderHeader(ListHeaderComponent);

  if (parallax) {
    return (
      <StandaloneFlashList
        {...(props as any)}
        chrome={chrome}
        header={header}
        parallax={parallax}
        wrapperClass={wrapperClass}
      />
    );
  }

  return (
    <TabsFlashList
      {...(props as any)}
      chrome={chrome}
      header={header}
      wrapperClass={wrapperClass}
    />
  );
}

/**
 * Inside web tabs: the header overlays the list (screen-layout-tabs.web.tsx),
 * so the list starts below it — a spacer inside the scroll content, plus the
 * caller's own header — and reports its offset, which collapses that header.
 */
function TabsFlashList<T>({
  chrome,
  header,
  wrapperClass,
  ...props
}: Props<T> & {
  chrome: Chrome;
  header: ReactNode;
  wrapperClass?: string;
}) {
  const { scrollY, contentInsetTop = 0 } = useScreenLayout();
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (scrollY) scrollY.value = e.nativeEvent.contentOffset.y;
  };

  return (
    <Animated.View
      style={[chrome.wrapStyle, contentInsetTop > 0 && { marginTop: 0 }]}
      className={wrapperClass}
    >
      <FlashList
        {...(props as any)}
        style={{ flex: 1 }}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        ListHeaderComponent={
          contentInsetTop > 0 ? (
            <>
              <View style={{ height: contentInsetTop + 16 }} />
              {header}
            </>
          ) : (
            header
          )
        }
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
  header,
  parallax,
  wrapperClass,
  ...props
}: Props<T> & {
  chrome: Chrome;
  header: ReactNode;
  parallax: ParallaxScrollViewContextValue;
  wrapperClass?: string;
}) {
  // Plain (non-worklet) callback — see the native StandaloneFlashList's own
  // comment on why useAnimatedScrollHandler's result can't cross this
  // component boundary. Keeps the header-collapse animation (driven by
  // `scrollY`/`progress`) in sync with this list's real scroll position.
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    parallax.scrollY.value = e.nativeEvent.contentOffset.y;
  };

  return (
    <Animated.View style={chrome.wrapStyle} className={wrapperClass}>
      {/* `contentContainerStyle` is typed (inherited from ScrollViewProps)
       * but never actually read by @shopify/flash-list v2's own rendering —
       * it's a JS-only rewrite with no contentContainerStyle support at all
       * (confirmed: not referenced anywhere in its dist code). A real
       * rendered spacer is the only thing that actually pushes the first
       * item down below the absolutely-positioned sticky header. */}
      <View
        style={{
          height: parallax.expandedHeight,
        }}
      />
      {header}
      <FlashList
        {...(props as any)}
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
