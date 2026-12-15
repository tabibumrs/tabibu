import { useState, useEffect, useRef, type ReactElement } from "react";
import {
  resolveSummaryCards,
  useSummaryCardsLayout,
  useSummaryCardsTransition,
} from "@/components/screens/screen-layout/summary-cards-layout";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs } from "react-native-collapsible-tab-view";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import {
  TOP_BAR_H,
  HEADER_TOP_EXTRA,
  TAB_STRIP_H,
} from "@/components/screens/screen-layout/constants";
import { ProgressBlurView } from "@/components/ui/progress-blur-view";
import { ScreenTabStrip } from "@/components/screens/screen-layout/screen-tab-strip";
import { ScreenSearchOverflowPills } from "@/components/screens/screen-layout/screen-search-overflow-pills";
import { useThemeColor } from "@/hooks/use-theme-color";
import {
  ScreenLayoutContext,
  type ScreenLayoutContextValue,
} from "@/components/screens/screen-layout/screen-layout-context";
import { ScreenLayoutTabsHeader } from "./screen-layout-tabs-header";
import { ScreenFilterSheet } from "@/components/screens/screen-layout/screen-filter-sheet";
import { createTabChangeHandler } from "./handle-tab-change";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import type { QueryParams } from "@/lib/api/http-client";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";
import { Glass } from "@/components/ui/glass";

interface ScreenLayoutTabsProps {
  config: ScreenLayoutConfig;
  children: ReactElement | ReactElement[];
}

export function ScreenLayoutTabs({ config, children }: ScreenLayoutTabsProps) {
  const { md } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const themeBackground = useThemeColor("background");
  const Background = config.background;
  const backgroundColor = Background
    ? "transparent"
    : (config.backgroundColor ?? themeBackground);

  const params = useLocalSearchParams<Record<string, string>>();
  const [activeTabName, setActiveTabName] = useState(
    () => params.tab ?? config.tabs?.[0]?.id ?? "",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [selectedOption, setSelectedOption] = useState("");
  const [isSearchExpanded, setSearchExpanded] = useState(false);
  const filterSheetRef = useRef<BottomSheetMethods>(null);
  const [filterValues, setFilterValuesState] = useState<
    Record<string, QueryParams>
  >(() => {
    if (!params.tab) return {};
    const { tab: _tab, ...rest } = params;
    return { [params.tab]: rest as QueryParams };
  });
  const setFilterValues = (key: string, values: QueryParams) =>
    setFilterValuesState((s) => ({ ...s, [key]: values }));

  const handleTabChange = createTabChangeHandler({
    config,
    activeTabName,
    filterValues,
    setActiveTab: setActiveTabName,
    setFilterValues: setFilterValuesState,
  });

  // react-native-collapsible-tab-view's own onTabPress (tabBarProps.onTabPress
  // below) jumps via the pager's *animated* setPage, which sweeps
  // continuously through every page between the current one and the
  // target — and its onTabChange fires once per integer index that sweep
  // crosses, not just once at the destination. Tapping a tab several pages
  // away would otherwise flash through every tab in between as "active"
  // (each one re-triggering ScreenTabStrip's own scroll-to-index) before
  // settling on the one actually tapped.
  //
  // Rather than patch the library's pager-jump animation, track what we
  // ourselves just asked it to jump to, and ignore every onTabChange call
  // that doesn't match it — only the first one that does (the real
  // destination) is treated as a real change. A genuine swipe (no pending
  // target) is untouched and still updates immediately, one page at a time.
  const pendingTabTarget = useRef<string | null>(null);
  const handleTabPress = (
    libraryOnTabPress: (name: string) => void,
    id: string,
  ) => {
    pendingTabTarget.current = id;
    libraryOnTabPress(id);
  };
  const handleLibraryTabChange = (tabName: string) => {
    if (pendingTabTarget.current && tabName !== pendingTabTarget.current) {
      return;
    }
    pendingTabTarget.current = null;
    handleTabChange(tabName);
  };

  // The active tab's cards — `summaryCards` can differ per tab — sized by
  // the same hook the grid renders with, so the header always fits them.
  const summaryCards = useSummaryCardsTransition(
    resolveSummaryCards(config, activeTabName),
  );
  const { height: cardsAreaHeight, collapsedHeight: cardsCollapsedHeight } =
    useSummaryCardsLayout(summaryCards.shown);

  // Full header height (expanded) and minimum (collapsed = just the top bar).
  // The library drives the translateY from expandedHeight down to collapsedHeight;
  // ScreenLayoutTabsHeader reads top.value to animate elements inside accordingly.
  const expandedHeight =
    TOP_BAR_H +
    cardsAreaHeight +
    insets.top +
    HEADER_TOP_EXTRA +
    (config.headerExtraHeight ?? 0);
  // With cards, collapsed keeps the pill row they shrink into, pinned under
  // the title row (plus the header's top breathing room it sits after).
  const collapsedHeight =
    TOP_BAR_H +
    insets.top +
    (cardsCollapsedHeight > 0 ? HEADER_TOP_EXTRA + cardsCollapsedHeight : 0);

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
  const padStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
  }));

  const ctx: ScreenLayoutContextValue = {
    summaryCards,
    activeTab: activeTabName,
    onTabChange: handleTabChange,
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

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <View style={{ flex: 1 }}>
        {Background ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Background />
          </View>
        ) : null}
        <Tabs.Container
          headerHeight={expandedHeight}
          minHeaderHeight={collapsedHeight}
          allowHeaderOverscroll
          // Mount each inner tab on first visit, not all up front — a patient
          // detail screen has 16 tabs, and every push used to mount them all.
          lazy
          onTabChange={({ tabName }) => handleLibraryTabChange(tabName)}
          headerContainerStyle={{
            backgroundColor: "transparent",
            shadowOpacity: 0,
            elevation: 0,
          }}
          containerStyle={{ backgroundColor }}
          renderHeaderBackground={() => (
            <ProgressBlurView
              edge="top"
              tintColor={config.blurTintColor ?? themeBackground}
              intensity={50}
              style={StyleSheet.absoluteFill}
            />
          )}
          renderHeader={(tabBarProps) => (
            <ScreenLayoutTabsHeader
              config={config}
              cardsAreaHeight={cardsAreaHeight}
              expandedHeight={expandedHeight}
              collapsedHeight={collapsedHeight}
              activeTab={activeTabName}
              onTabPress={(id) => handleTabPress(tabBarProps.onTabPress, id)}
              onSearchChange={setSearchQuery}
            />
          )}
          renderTabBar={(tabBarProps) => {
            if (md) return null;
            return (
              <Animated.View
                style={[padStyle, { zIndex: 1000 }]}
                className="self-center"
              >
                <Glass
                  interactive
                  radius={999}
                  fallbackClassName="bg-card border border-border"
                  className="py-1"
                  style={{
                    height: TAB_STRIP_H,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ScreenTabStrip
                    tabs={config.tabs!}
                    activeTab={activeTabName}
                    onTabChange={(id) =>
                      handleTabPress(tabBarProps.onTabPress, id)
                    }
                  />
                </Glass>
              </Animated.View>
            );
          }}
        >
          {children as any}
        </Tabs.Container>
        {!md ? (
          <ProgressBlurView
            edge="bottom"
            tintColor={config.blurTintColor ?? themeBackground}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 72,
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
