import { useState, useEffect, useRef, type ReactElement } from "react";
import { View } from "react-native";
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
  CARD_H,
  CARD_GAP,
  CARDS_PADDING,
  HEADER_TOP_EXTRA,
  TAB_STRIP_H,
} from "@/components/screens/screen-layout/constants";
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
  const { select, md } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const themeBackground = useThemeColor("background");
  const backgroundColor = config.backgroundColor ?? themeBackground;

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

  const cardCount = config.summaryCards?.length ?? 0;
  const columns = select({ xs: 2, md: 4 }) ?? 2;
  const cardRows = cardCount > 0 ? Math.ceil(cardCount / columns) : 0;
  const cardsAreaHeight =
    cardRows > 0
      ? CARDS_PADDING + cardRows * CARD_H + (cardRows - 1) * CARD_GAP
      : 0;

  // Full header height (expanded) and minimum (collapsed = just the top bar).
  // The library drives the translateY from expandedHeight down to collapsedHeight;
  // ScreenLayoutTabsHeader reads top.value to animate elements inside accordingly.
  const expandedHeight =
    TOP_BAR_H +
    cardsAreaHeight +
    insets.top +
    HEADER_TOP_EXTRA +
    (config.headerExtraHeight ?? 0);
  const collapsedHeight = TOP_BAR_H + insets.top;

  const targetPaddingLeft = md ? (pinned ? 260 : 72) : 0;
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
  };

  const showOverflowPills =
    !md &&
    isSearchExpanded &&
    config.search != null &&
    (config.actions?.length ?? 0) > 0;

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <View style={{ flex: 1 }}>
        <Tabs.Container
          headerHeight={expandedHeight}
          minHeaderHeight={collapsedHeight}
          allowHeaderOverscroll
          onTabChange={({ tabName }) => handleTabChange(tabName)}
          headerContainerStyle={{
            backgroundColor: "transparent",
            shadowOpacity: 0,
            elevation: 0,
          }}
          containerStyle={{ backgroundColor }}
          renderHeader={(tabBarProps) => (
            <ScreenLayoutTabsHeader
              config={config}
              cardsAreaHeight={cardsAreaHeight}
              expandedHeight={expandedHeight}
              collapsedHeight={collapsedHeight}
              activeTab={activeTabName}
              onTabPress={tabBarProps.onTabPress}
              onSearchChange={setSearchQuery}
            />
          )}
          renderTabBar={(tabBarProps) => {
            if (md) return null;
            return (
              <Animated.View style={padStyle} className="self-center">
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
                    onTabChange={tabBarProps.onTabPress}
                  />
                </Glass>
              </Animated.View>
            );
          }}
        >
          {children as any}
        </Tabs.Container>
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
