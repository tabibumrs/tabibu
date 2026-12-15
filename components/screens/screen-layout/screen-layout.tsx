import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  resolveSummaryCards,
  useSummaryCardsLayout,
  useSummaryCardsTransition,
} from "./summary-cards-layout";
import { StyleSheet, View } from "react-native";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";
import ParallaxScrollView from "@/components/ui/parallax-scroll-view/parallax-scroll-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { ProgressBlurView } from "@/components/ui/progress-blur-view";
import { ScreenHeader } from "./screen-header";
import { ScreenSearchOverflowPills } from "./screen-search-overflow-pills";
import { ScreenFilterSheet } from "./screen-filter-sheet";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import type { QueryParams } from "@/lib/api/http-client";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ScreenLayoutContext,
  type ScreenLayoutContextValue,
} from "./screen-layout-context";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  TOP_BAR_H,
  HEADER_TOP_EXTRA,
} from "./constants";
import { useThemeColor } from "@/hooks/use-theme-color";

interface ScreenLayoutProps {
  config: ScreenLayoutConfig;
  children: ReactNode;
  /**
   * False when `children` is a `ScreenLayoutFlashList` (or any other child
   * that owns its own virtualized scroll) instead of plain scrollable
   * content — a FlashList can't nest inside this layout's own ScrollView
   * (RN's "VirtualizedLists inside plain ScrollViews" problem). The child
   * then wires its own `onScroll` onto `useParallaxScrollView().scrollHandler`
   * to keep the header collapse animation in sync, and owns its own
   * paddingLeft/paddingBottom/header-offset paddingTop entirely itself
   * (see ScreenLayoutFlashList's standalone branch) — this layout applies
   * none of its usual content padding in that case, to avoid doubling it.
   * @default true
   */
  scrollable?: boolean;
}

export function ScreenLayout({
  config,
  children,
  scrollable = true,
}: ScreenLayoutProps) {
  const { md } = useBreakpoint();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [selectedOption, setSelectedOption] = useState("");
  const [isSearchExpanded, setSearchExpanded] = useState(false);
  const filterSheetRef = useRef<BottomSheetMethods>(null);
  const [filterValues, setFilterValuesState] = useState<
    Record<string, QueryParams>
  >({});
  const setFilterValues = (key: string, values: QueryParams) =>
    setFilterValuesState((s) => ({ ...s, [key]: values }));
  const insets = useSafeAreaInsets();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const backgroundColor = useThemeColor("background");

  // The active tab's cards — `summaryCards` can differ per tab — sized by
  // the same hook the grid renders with, so the header always fits them.
  const summaryCards = useSummaryCardsTransition(
    resolveSummaryCards(config, ""),
  );
  const { height: cardsAreaHeight, collapsedHeight: cardsCollapsedHeight } =
    useSummaryCardsLayout(summaryCards.shown);

  const expandedHeight =
    TOP_BAR_H +
    cardsAreaHeight +
    insets.top +
    HEADER_TOP_EXTRA +
    (config.headerExtraHeight ?? 0);
  // Collapsed keeps the pill row the summary cards shrink into.
  const collapsedHeight =
    TOP_BAR_H + insets.top + HEADER_TOP_EXTRA + cardsCollapsedHeight;

  const targetPaddingLeft = config.ignoreSidebarInset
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

  const contentStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
  }));

  const ctx: ScreenLayoutContextValue = {
    summaryCards,
    activeTab: "",
    onTabChange: () => {},
    searchQuery,
    selectedDate,
    setSelectedDate,
    selectedOption,
    setSelectedOption,
    isSearchExpanded,
    setSearchExpanded,
    filterSheetRef,
    filterValues,
    setFilterValues,
    ignoreSidebarInset: config.ignoreSidebarInset ?? false,
  };

  const showOverflowPills =
    !md &&
    isSearchExpanded &&
    config.search != null &&
    (config.actions?.length ?? 0) > 0;

  const Background = config.background;

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <View style={{ flex: 1 }}>
        {Background ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Background />
          </View>
        ) : null}
        <ParallaxScrollView
          sticky
          scrollable={scrollable}
          backgroundColor={Background ? "transparent" : config.backgroundColor}
          expandedHeight={expandedHeight}
          collapsedHeight={collapsedHeight}
          headerImage={
            <>
              <ProgressBlurView
                edge="top"
                tintColor={config.blurTintColor ?? backgroundColor}
                style={StyleSheet.absoluteFill}
              />
              <ScreenHeader
                config={config}
                cardsAreaHeight={cardsAreaHeight}
                onSearchChange={setSearchQuery}
                style={contentStyle}
              />
            </>
          }
        >
          {scrollable ? (
            <Animated.View
              style={[{ flex: 1, paddingBottom: md ? 0 : 92 }, contentStyle]}
            >
              {children}
            </Animated.View>
          ) : (
            children
          )}
        </ParallaxScrollView>
        {/* Mobile only — md+ has no floating pill tab bar at the bottom edge
         * for content to fade under; matches the 92pt clearance the content
         * wrapper above already reserves for it. */}
        {!md ? (
          <ProgressBlurView
            edge="bottom"
            tintColor={config.blurTintColor ?? backgroundColor}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 92,
            }}
          />
        ) : null}
        {showOverflowPills ? (
          <ScreenSearchOverflowPills
            actions={config.actions!}
            module={config.module}
          />
        ) : null}
        <ScreenFilterSheet config={config} />
      </View>
    </ScreenLayoutContext.Provider>
  );
}
