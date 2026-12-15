import {
  Children,
  isValidElement,
  useState,
  useEffect,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  resolveSummaryCards,
  useSummaryCardsLayout,
  useSummaryCardsTransition,
} from "@/components/screens/screen-layout/summary-cards-layout";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import { ProgressBlurView } from "@/components/ui/progress-blur-view";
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
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";
import { Glass } from "@/components/ui/glass";
import {
  PILL_ROW_H,
  TAB_STRIP_H,
  TOP_BAR_H,
} from "@/components/screens/screen-layout/constants";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColor } from "@/hooks/use-theme-color";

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

  const { md } = useBreakpoint();
  const pinned = useUIStore((s) => s.sidebarPinned);

  // The active tab's cards — `summaryCards` can differ per tab — sized by
  // the same hook the grid renders with, so the header always fits them.
  const summaryCards = useSummaryCardsTransition(
    resolveSummaryCards(config, activeTabName),
  );
  const { height: cardsAreaHeight, collapsedHeight: cardsCollapsedHeight } =
    useSummaryCardsLayout(summaryCards.shown);
  const insets = useSafeAreaInsets();
  const themeBackground = useThemeColor("background");

  // Scroll-driven collapse, as on native: the active tab's body reports its
  // offset into `scrollY` (ScreenLayoutScrollView/ScreenLayoutFlashList,
  // via context), and the header shrinks with it — headerExtra away, the
  // summary cards down into their pill row. The header overlays the body
  // (absolute, blurred) rather than sitting in flow: in flow, a shrinking
  // header would grow the body's viewport, which near the end of a short
  // list clamps its scroll offset and re-expands the header — a loop.
  const scrollY = useSharedValue(0);
  useEffect(() => {
    // Only the active tab is mounted here; a new one starts at the top.
    scrollY.value = 0;
  }, [activeTabName, scrollY]);
  const showMobileStrip = !md && !!config.tabs?.length;
  const stripHeight = showMobileStrip ? TAB_STRIP_H + 8 : 0;
  const collapseSpan = Math.max(
    // The area itself closes to the full pill row; the tuck is a lift.
    (config.headerExtraHeight ?? 0) +
      cardsAreaHeight -
      (cardsCollapsedHeight > 0 ? PILL_ROW_H : 0),
    1,
  );
  const expandedHeight =
    insets.top +
    TOP_BAR_H +
    (config.headerExtraHeight ?? 0) +
    cardsAreaHeight +
    stripHeight;

  const hPad = md ? 32 : 16;
  const sidebarInset = config.ignoreSidebarInset
    ? 0
    : md
      ? pinned
        ? 260
        : 72
      : 0;
  const targetPaddingLeft = sidebarInset + hPad;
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
    scrollY,
    contentInsetTop: expandedHeight,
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

  const Background = config.background;

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <View style={{ flex: 1 }}>
        {Background ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Background />
          </View>
        ) : null}
        {/* Active tab content — scrolls up under the header overlay; its
            scroll content starts at contentInsetTop. */}
        <View style={{ flex: 1 }}>{activeContent}</View>

        <View pointerEvents="box-none" style={styles.overlay}>
          <ProgressBlurView
            edge="top"
            tintColor={config.blurTintColor ?? themeBackground}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View style={padStyle}>
            <ScreenHeaderRow
              config={config}
              collapse={scrollY}
              collapseRange={[0, collapseSpan]}
              cardsAreaHeight={cardsAreaHeight}
              onSearchChange={setSearchQuery}
              animateHeight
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

          {showMobileStrip ? (
            <Glass
              interactive
              radius={999}
              fallbackClassName="bg-card border border-border"
              className="self-center"
              style={{ marginBottom: 8 }}
            >
              <ScreenTabStrip
                tabs={config.tabs!}
                activeTab={activeTabName}
                onTabChange={handleTabChange}
              />
            </Glass>
          ) : null}
        </View>

        {/* Mobile-width only — md+ has no floating pill tab bar at the
         * bottom edge for content to fade under. */}
        {!md ? (
          <ProgressBlurView
            edge="bottom"
            tintColor={config.blurTintColor ?? themeBackground}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 92,
            }}
          />
        ) : null}
        <ScreenFilterSheet config={config} />
      </View>
    </ScreenLayoutContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
});
