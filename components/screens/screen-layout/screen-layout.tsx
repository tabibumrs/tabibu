import { useState, useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";
import ParallaxScrollView from "@/components/ui/parallax-scroll-view/parallax-scroll-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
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
  CARD_H,
  CARD_GAP,
  CARDS_PADDING,
  HEADER_TOP_EXTRA,
} from "./constants";

interface ScreenLayoutProps {
  config: ScreenLayoutConfig;
  children: ReactNode;
}

export function ScreenLayout({ config, children }: ScreenLayoutProps) {
  const { select, md } = useBreakpoint();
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

  const cardCount = config.summaryCards?.length ?? 0;
  const columns = select({ xs: 2, md: 4 }) ?? 2;
  const cardRows = cardCount > 0 ? Math.ceil(cardCount / columns) : 0;

  const cardsAreaHeight =
    cardRows > 0
      ? CARDS_PADDING + cardRows * CARD_H + (cardRows - 1) * CARD_GAP
      : 0;

  const expandedHeight =
    TOP_BAR_H +
    cardsAreaHeight +
    insets.top +
    HEADER_TOP_EXTRA +
    (config.headerExtraHeight ?? 0);
  const collapsedHeight = TOP_BAR_H + insets.top + HEADER_TOP_EXTRA;

  const targetPaddingLeft = md ? (pinned ? 260 : 72) : 0;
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
  };

  const showOverflowPills =
    !md && isSearchExpanded && config.search != null && (config.actions?.length ?? 0) > 0;

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <View style={{ flex: 1 }}>
        <ParallaxScrollView
          sticky
          backgroundColor={config.backgroundColor}
          expandedHeight={expandedHeight}
          collapsedHeight={collapsedHeight}
          headerImage={
            <ScreenHeader
              config={config}
              cardsAreaHeight={cardsAreaHeight}
              onSearchChange={setSearchQuery}
              style={contentStyle}
            />
          }
        >
          <Animated.View
            style={[{ flex: 1, paddingBottom: md ? 0 : 92 }, contentStyle]}
          >
            {children}
          </Animated.View>
        </ParallaxScrollView>
        {showOverflowPills ? (
          <ScreenSearchOverflowPills actions={config.actions!} module={config.module} />
        ) : null}
        <ScreenFilterSheet config={config} />
      </View>
    </ScreenLayoutContext.Provider>
  );
}
