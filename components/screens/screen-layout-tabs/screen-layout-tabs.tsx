import { useState, useEffect, type ReactElement } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Tabs } from "react-native-collapsible-tab-view";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { duration } from "@/components/ui/animate";
import {
  ScreenTabStrip,
  TAB_STRIP_H,
} from "@/components/screens/screen-layout/screen-tab-strip";
import { TOP_BAR_H } from "@/components/screens/screen-layout/screen-top-bar";
import { useThemeColor } from "@/hooks/use-theme-color";
import {
  ScreenLayoutContext,
  type ScreenLayoutContextValue,
} from "@/components/screens/screen-layout/screen-layout-context";
import { ScreenLayoutTabsHeader } from "./screen-layout-tabs-header";
import type { ScreenLayoutConfig } from "@/types/screen-layout";

const CARD_H = 124;
const CARD_GAP = 12;
const CARDS_PADDING = 16;
const HEADER_TOP_EXTRA = 10;

interface ScreenLayoutTabsProps {
  config: ScreenLayoutConfig;
  children: ReactElement | ReactElement[];
}

export function ScreenLayoutTabs({ config, children }: ScreenLayoutTabsProps) {
  const { select, md } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const backgroundColor = useThemeColor("background");
  const colorScheme = useColorScheme() ?? "light";
  const headerBgPalette = config.headerBackgroundColor ?? {
    light: "#F7F7F8",
    dark: "#0A0A0B",
  };
  const headerBgColor = headerBgPalette[colorScheme];

  const [activeTabName, setActiveTabName] = useState(
    config.tabs?.[0]?.id ?? "",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [selectedOption, setSelectedOption] = useState(
    config.topBarRight?.type === "select"
      ? (config.topBarRight.options?.[0]?.value ?? "")
      : "",
  );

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

  // Sidebar left-padding shared value — applied to both the tab bar wrapper
  // and the content area so everything shifts together.
  const extraPaddingLeft = md ? 16 : 0;
  const targetPaddingLeft = md ? (pinned ? 260 : 72) : 16;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, {
      duration: duration.ui,
    });
  }, [targetPaddingLeft, paddingLeftSV]);
  const padStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value + extraPaddingLeft,
  }));

  const ctx: ScreenLayoutContextValue = {
    activeTab: activeTabName,
    onTabChange: setActiveTabName,
    searchQuery,
    selectedDate,
    setSelectedDate,
    selectedOption,
    setSelectedOption,
  };

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <Tabs.Container
        headerHeight={expandedHeight}
        minHeaderHeight={collapsedHeight}
        onTabChange={({ tabName }) => setActiveTabName(tabName)}
        headerContainerStyle={{
          backgroundColor: headerBgColor,
          shadowOpacity: 0,
          elevation: 0,
        }}
        containerStyle={{ backgroundColor }}
        renderHeader={() => (
          <ScreenLayoutTabsHeader
            config={config}
            cardsAreaHeight={cardsAreaHeight}
            expandedHeight={expandedHeight}
            collapsedHeight={collapsedHeight}
            onSearchChange={setSearchQuery}
            onSelectChange={setSelectedOption}
          />
        )}
        renderTabBar={({ onTabPress }) => (
          <Animated.View
            style={[
              {
                height: TAB_STRIP_H,
                paddingRight: md ? 32 : 16,
                backgroundColor: headerBgColor,
              },
              padStyle,
            ]}
          >
            <ScreenTabStrip
              tabs={config.tabs!}
              activeTab={activeTabName}
              onTabChange={onTabPress}
            />
          </Animated.View>
        )}
      >
        {/* Cast required: library types TabReactElement narrower than ReactElement */}
        {children as any}
      </Tabs.Container>
    </ScreenLayoutContext.Provider>
  );
}
