import {
  Children,
  isValidElement,
  useState,
  useEffect,
  type ReactElement,
  type ReactNode,
} from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { View, StyleSheet, Platform } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import { ScreenTabStrip } from "@/components/screens/screen-layout/screen-tab-strip";
import { ScreenHeaderRow } from "@/components/screens/screen-layout/screen-header-row";
import {
  ScreenLayoutContext,
  type ScreenLayoutContextValue,
} from "@/components/screens/screen-layout/screen-layout-context";
import { ScreenFilterSheet } from "@/components/screens/screen-layout/screen-filter-sheet";
import { createTabChangeHandler } from "./handle-tab-change";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import type { QueryParams } from "@/lib/api/http-client";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import {
  CARD_H,
  CARD_GAP,
  CARDS_PADDING,
} from "@/components/screens/screen-layout/constants";

interface ScreenLayoutTabsProps {
  config: ScreenLayoutConfig;
  children: ReactElement | ReactElement[];
}

export function ScreenLayoutTabs({ config, children }: ScreenLayoutTabsProps) {
  const params = useLocalSearchParams<Record<string, string>>();
  const [activeTabName, setActiveTabName] = useState(
    () => params.tab ?? config.tabs?.[0]?.id ?? "",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [selectedOption, setSelectedOption] = useState("");
  const [isSearchExpanded, setSearchExpanded] = useState(false);
  const [isFilterExpanded, setFilterExpanded] = useState(false);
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

  const { md, select } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);

  const cardCount = config.summaryCards?.length ?? 0;
  const columns = select({ xs: 2, md: 4 }) ?? 2;
  const cardRows = cardCount > 0 ? Math.ceil(cardCount / columns) : 0;
  const cardsAreaHeight =
    cardRows > 0
      ? CARDS_PADDING + cardRows * CARD_H + (cardRows - 1) * CARD_GAP
      : 0;

  // No scroll-collapse mechanism on this web layout — header stays fully
  // expanded (collapse=0) at all times, matching today's static behavior.
  const collapse = useSharedValue(0);

  const hPad = md ? 32 : 16;
  const targetPaddingLeft = (md ? (pinned ? 260 : 72) : 0) + hPad;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);
  const padStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
    paddingRight: hPad,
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
    isFilterExpanded,
    setFilterExpanded,
    filterValues,
    setFilterValues,
  };

  // Find active tab content by matching the `name` prop on each child.
  // Works for both ScreenTabs.Tab (web marker) and ScreenTab (data marker).
  let activeContent: ReactNode = null;
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if ((child.props as any).name === activeTabName) {
      activeContent = (child.props as any).children ?? null;
    }
  });

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <View style={{ flex: 1 }}>
        <Animated.View style={padStyle}>
          <ScreenHeaderRow
            config={config}
            collapse={collapse}
            collapseRange={[0, 1]}
            cardsAreaHeight={cardsAreaHeight}
            onSearchChange={setSearchQuery}
            tabsSlot={
              config.tabs?.length
                ? {
                    tabs: config.tabs,
                    activeTab: activeTabName,
                    onTabPress: handleTabChange,
                  }
                : undefined
            }
          />
        </Animated.View>

        {!md && config.tabs?.length ? (
          <Animated.View className="relative self-center border border-border overflow-hidden flex items-center justify-center rounded-full">
            <AdaptiveView
              style={StyleSheet.absoluteFillObject}
              blurIntensity={80}
              activate={Platform.OS !== "android"}
              className="bg-card"
              glassEffect="regular"
              opacity={1}
            />
            <ScreenTabStrip
              tabs={config.tabs}
              activeTab={activeTabName}
              onTabChange={handleTabChange}
            />
          </Animated.View>
        ) : null}

        {/* Active tab content */}
        <View style={{ flex: 1 }}>{activeContent}</View>
        <ScreenFilterSheet config={config} />
      </View>
    </ScreenLayoutContext.Provider>
  );
}
