import { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  type ViewStyle,
  type LayoutChangeEvent,
} from "react-native";
import { router } from "expo-router";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
  type AnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import {
  partialRange,
  PILL_ROW_H,
  PILL_ROW_TUCK,
  TOP_BAR_H,
  ACTION_BTN_SIZE,
  ROW_GAP,
  TABS_MIN_WIDTH,
  TAB_STRIP_H,
} from "./constants";
import {
  ScreenTitleMobile,
  ScreenTitleWide,
  BackButtonPill,
} from "./screen-title";
import { ScreenTabStrip } from "./screen-tab-strip";
import { ScreenActionsRow } from "./screen-actions-row";
import {
  ScreenSearchTakeoverMobile,
  ScreenSearchTakeoverWide,
} from "./screen-search-takeover";
import { ScreenSummaryCards } from "./screen-summary-cards";
import { ScreenNativeChrome, useNativeChrome } from "./native-chrome";
import { useScreenLayout } from "./screen-layout-context";
import { toFilterQueryParams } from "@/lib/forms";
import type {
  ScreenActionConfig,
  ScreenLayoutConfig,
  ScreenTabConfig,
} from "@/types/screen-layout";
import { Glass } from "@/components/ui/glass";
import { MorphingContainer } from "@/components/ui/morphing-container";
import { duration, easing } from "@/components/ui/animate";

export interface ScreenHeaderRowTabsSlot {
  tabs: ScreenTabConfig[];
  activeTab: string;
  onTabPress: (name: string) => void;
}

interface ScreenHeaderRowProps {
  config: ScreenLayoutConfig;
  /**
   * Raw, un-normalized shared value driving collapse — pass straight
   * through, never wrap in useDerivedValue (chaining off a library-owned
   * value like react-native-collapsible-tab-view's `top` creates a layout
   * feedback loop that jitters the header). `collapseRange` normalizes it
   * inline instead.
   */
  collapse: SharedValue<number>;
  collapseRange: [number, number];
  cardsAreaHeight: number;
  onSearchChange?: (q: string) => void;
  /** Present only for ScreenLayoutTabs; when set and `md`, tabs render centered in the title row. */
  tabsSlot?: ScreenHeaderRowTabsSlot;
  style?: AnimatedStyle<ViewStyle>;
  /**
   * Whether headerExtra/summaryCards also animate `height` while collapsing
   * (opacity always animates). Only safe when `collapse` isn't itself
   * derived from layout — true for ScreenLayout's raw scroll `progress`,
   * but NOT for the tabs layout's `top` (owned by
   * react-native-collapsible-tab-view), where animating height creates a
   * layout feedback loop that jitters the header. @default false
   */
  animateHeight?: boolean;
  /**
   * Counter-translates the row by `-collapse.value` so it stays pinned while
   * the rest of the header slides away. Only needed when `collapse` is
   * react-native-collapsible-tab-view's `top`, which translates the entire
   * header block as you scroll — ScreenLayout's own `progress` never
   * translates its container (it shrinks height instead), so no
   * compensation is needed there. @default false
   */
  compensateRowTranslateY?: boolean;
}

export function ScreenHeaderRow({
  config,
  collapse,
  collapseRange,
  cardsAreaHeight,
  onSearchChange,
  tabsSlot,
  style,
  animateHeight = false,
  compensateRowTranslateY = false,
}: ScreenHeaderRowProps) {
  const { md } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const ctx = useScreenLayout();
  const [rowWidth, setRowWidth] = useState(0);
  const [titleWidth, setTitleWidth] = useState(0);
  const [actionsWidth, setActionsWidth] = useState(0);
  // Mobile-only: back button's rendered width (0 when absent), used to pad
  // the absolutely-centered title away from it. Distinct from `titleWidth`
  // (the larger flex:1 slot width, still needed for actionsMaxWidth) which
  // would over-pad the title if used here instead.
  const [leadingWidth, setLeadingWidth] = useState(0);

  // Content-gated, not just config.filters truthy — a screen mid-fetch
  // (options not loaded) shouldn't show a button opening an empty sheet.
  // Resolved off the active tab so switching tabs hides/shows it automatically.
  const activeFilters = config.filters?.[ctx.activeTab];
  // "query" filter field auto-enables search (writing into filterValues)
  // with no config.search needed. Explicit config.search always wins over
  // this auto-detection; hiding "query" via fieldOverrides opts back out
  // (e.g. a per-patient Visits tab where a generic "query" field makes no
  // sense).
  const hasQueryFilter = (activeFilters?.options ?? []).some(
    (o) => o.field === "query" && !activeFilters?.fieldOverrides?.query?.hidden,
  );
  const useFilterQueryRouting = config.search == null && hasQueryFilter;
  const hasSearch = config.search != null || hasQueryFilter;
  const showTakeover = hasSearch && ctx.isSearchExpanded;
  // Dedicated-search screens (config.search.takeover) get an always-visible
  // pill icon; otherwise search is just another action in the normal
  // list/overflow treatment (see ScreenSearchConfig.takeover for why).
  const dedicatedSearch = hasSearch && !!config.search?.takeover;
  const searchAction: ScreenActionConfig | null =
    hasSearch && !dedicatedSearch
      ? {
          label: "Search",
          icon: "magnifyingglass",
          onPress: () => ctx.setSearchExpanded(true),
        }
      : null;
  const hasFilters =
    (activeFilters?.options?.length ?? 0) +
      (activeFilters?.sortFields?.length ?? 0) +
      (activeFilters?.fields?.length ?? 0) >
    0;
  const filterAction: ScreenActionConfig | null = hasFilters
    ? {
        label: "Filters",
        icon: "line.3.horizontal.decrease",
        order: 0,
        onPress: () => ctx.filterSheetRef.current?.present(),
      }
    : null;
  const actions = [
    ...(filterAction ? [filterAction] : []),
    ...(searchAction ? [searchAction] : []),
    ...(config.actions ?? []),
  ];
  const native = useNativeChrome(config);

  // Fades out well before the row finishes collapsing, so headerExtra/
  // summaryCards are invisible before they'd scroll under the now-pinned row.
  const fadeRange = partialRange(collapseRange, 0.35);
  // Pull the plain number out of `config` before the worklet — closing over
  // `config` itself would capture the whole object (ReactNodes/callbacks)
  // for UI-thread serialization, which isn't safe.
  const headerExtraHeight = config.headerExtraHeight ?? 0;
  const extraCollapsibleStyle = useAnimatedStyle(() => ({
    height: animateHeight
      ? interpolate(collapse.value, collapseRange, [headerExtraHeight, 0])
      : undefined,
    opacity: interpolate(
      collapse.value,
      fadeRange,
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));
  // The cards don't fade: they shrink into the pill row, which stays —
  // so the area closes down to that row rather than to nothing.
  const cardsCollapsedHeight = ctx.summaryCards.shown.length > 0 ? PILL_ROW_H : 0;
  const cardsCollapsibleStyle = useAnimatedStyle(() => ({
    height: animateHeight
      ? interpolate(
          collapse.value,
          collapseRange,
          [cardsAreaHeight, cardsCollapsedHeight],
          Extrapolation.CLAMP,
        )
      : undefined,
    // Tuck the pill row up into the title bar's empty bottom strip (the
    // collapsed header is that much shorter — useSummaryCardsLayout). The
    // tabs header slides as a block, so there the pills place themselves
    // (summary-card.tsx) and the area stays put.
    transform: [
      {
        translateY:
          animateHeight && cardsCollapsedHeight > 0
            ? -PILL_ROW_TUCK *
              interpolate(collapse.value, collapseRange, [0, 1], Extrapolation.CLAMP)
            : 0,
      },
    ],
  }));
  // The card area's own height, eased toward the shown cards' height so a
  // tab with cards and one without (or a different row count) don't snap.
  const reducedMotion = useReducedMotion();
  const cardsArea = useSharedValue(cardsAreaHeight);
  useEffect(() => {
    cardsArea.value = reducedMotion
      ? cardsAreaHeight
      : withTiming(cardsAreaHeight, {
          duration: duration.slow,
          easing: easing.easeInOut,
        });
  }, [cardsAreaHeight, reducedMotion, cardsArea]);
  const cardsAreaStyle = useAnimatedStyle(() => ({
    height: cardsArea.value,
  }));

  const rowCompensateStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: compensateRowTranslateY ? -collapse.value : 0 }],
  }));

  const activeFilterValues = ctx.filterValues[ctx.activeTab];
  const searchQueryValue = useFilterQueryRouting
    ? ((activeFilterValues?.query as string | undefined) ?? "")
    : ctx.searchQuery;

  // Local draft only — nothing applies/URL-syncs until explicit submit.
  // Re-synced from the committed value on tab switch (or other external
  // change) so a stale draft never leaks across tabs. Adjusted during
  // render, not in useEffect, to avoid a one-render-late sync.
  const [searchDraft, setSearchDraft] = useState(searchQueryValue);
  const [syncedSearchQueryValue, setSyncedSearchQueryValue] =
    useState(searchQueryValue);
  if (searchQueryValue !== syncedSearchQueryValue) {
    setSyncedSearchQueryValue(searchQueryValue);
    setSearchDraft(searchQueryValue);
  }

  function commitSearch() {
    if (useFilterQueryRouting) {
      const params = toFilterQueryParams({ query: searchDraft });
      ctx.setFilterValues(ctx.activeTab, { ...activeFilterValues, ...params });
      router.setParams({
        query: params.query != null ? String(params.query) : undefined,
      });
      return;
    }
    onSearchChange?.(searchDraft);
  }

  const accessory = config.headerAccessory ?? null;
  const summaryCards = ctx.summaryCards;

  const backButton = config.showBack ? (
    <BackButtonPill backLabel={config.backLabel} />
  ) : null;

  const titleOrSearch = md ? (
    <MorphingContainer
      value={showTakeover ? "search" : "title"}
      animation="rotate"
    >
      <MorphingContainer.Item value="title">
        <ScreenTitleWide title={config.title} subtitle={config.subtitle} />
      </MorphingContainer.Item>
      <MorphingContainer.Item value="search">
        <ScreenSearchTakeoverWide
          placeholder={config.search?.placeholder}
          searchExpanded={ctx.isSearchExpanded}
          query={searchDraft}
          onChangeText={setSearchDraft}
          onSubmit={commitSearch}
          onClose={() => ctx.setSearchExpanded(false)}
        />
      </MorphingContainer.Item>
    </MorphingContainer>
  ) : (
    <ScreenTitleMobile
      title={config.title}
      subtitle={config.subtitle}
      collapse={collapse}
      collapseRange={collapseRange}
    />
  );

  const hasTabsSlot = md && !!tabsSlot && tabsSlot.tabs.length > 0;

  // Actions get whatever's left after title + a fixed minimum tabs
  // reservation (not the actions row's own measured width, see tabsMaxWidth
  // below) — this value DECIDES how many actions render, so it can't depend
  // on their own resulting size without a circular dependency.
  const actionsMaxWidth =
    rowWidth === 0
      ? undefined // no measurement yet — ScreenActionsRow falls back to "show all"
      : hasTabsSlot
        ? Math.max(
            ACTION_BTN_SIZE,
            rowWidth - titleWidth - TABS_MIN_WIDTH - ROW_GAP * 3.5,
          )
        : Math.max(ACTION_BTN_SIZE, rowWidth - titleWidth - ROW_GAP);

  // Uses the actions pill's actual measured width (not the reservation
  // above) so ScreenTabStrip's maxWidth is correct for scrolling, not just
  // hard-clipped. Settles over two renders: first pass uses the tabs'
  // default cap (actionsWidth still 0), second corrects once measured.
  const tabsMaxWidth =
    rowWidth === 0
      ? undefined
      : Math.max(
          ACTION_BTN_SIZE,
          rowWidth - titleWidth - actionsWidth - ROW_GAP * 3.5,
        );

  return (
    <Animated.View
      style={[styles.container, { paddingTop: insets.top }, style]}
    >
      {native ? (
        <ScreenNativeChrome
          config={config}
          actions={actions}
          activeTab={ctx.activeTab}
        />
      ) : null}
      <Animated.View
        style={[
          styles.row,
          { minHeight: TOP_BAR_H, gap: md ? ROW_GAP : 0 },
          rowCompensateStyle,
        ]}
        className="w-full"
        onLayout={(e: LayoutChangeEvent) => {
          const w = Math.floor(e.nativeEvent.layout.width);
          setRowWidth((prev) => (prev === w ? prev : w));
        }}
      >
        {/* iOS 26+ pilot: the native bar draws the title, back and
            actions (ScreenNativeChrome); the row keeps its height so the
            hero below sits exactly where it always does. */}
        {native ? null : md ? (
          <>
            <View
              style={[styles.rowChild]}
              className="flex-row items-center justify-between"
            >
              <View
                style={styles.titleAreaWide}
                onLayout={(e: LayoutChangeEvent) => {
                  const w = Math.floor(e.nativeEvent.layout.width);
                  setTitleWidth((prev) => (prev === w ? prev : w));
                }}
              >
                {backButton}
                {titleOrSearch}
              </View>

              {hasTabsSlot ? (
                <Glass
                  interactive
                  radius={999}
                  fallbackClassName="bg-card border border-border"
                  className="px-1.5 py-1"
                  style={{
                    height: TAB_STRIP_H,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ScreenTabStrip
                    wide
                    maxWidth={tabsMaxWidth}
                    tabs={tabsSlot!.tabs}
                    activeTab={tabsSlot!.activeTab}
                    onTabChange={tabsSlot!.onTabPress}
                  />
                </Glass>
              ) : null}
            </View>

            <View
              style={styles.trailing}
              onLayout={(e: LayoutChangeEvent) => {
                const w = Math.floor(e.nativeEvent.layout.width);
                setActionsWidth((prev) => (prev === w ? prev : w));
              }}
            >
              <ScreenActionsRow
                actions={actions}
                module={config.module}
                md={md}
                hasSearch={hasSearch}
                searchTakeover={dedicatedSearch}
                searchExpanded={ctx.isSearchExpanded}
                onSearchPress={() =>
                  ctx.setSearchExpanded(!ctx.isSearchExpanded)
                }
                maxWidth={actionsMaxWidth}
                maxVisible={config.maxVisibleActions}
                activeTab={ctx.activeTab}
              />
              {accessory}
            </View>
          </>
        ) : (
          <MorphingContainer
            value={showTakeover ? "search" : "normal"}
            animation={showTakeover ? "slide-in-right" : "slide-in-left"}
          >
            <MorphingContainer.Item value="normal">
              <View
                className="flex-row items-center justify-between"
                style={{ width: rowWidth || undefined }}
              >
                <View
                  style={styles.titleAreaMobile}
                  onLayout={(e: LayoutChangeEvent) => {
                    const w = Math.floor(e.nativeEvent.layout.width);
                    setTitleWidth((prev) => (prev === w ? prev : w));
                  }}
                >
                  <View
                    onLayout={(e: LayoutChangeEvent) => {
                      const w = Math.floor(e.nativeEvent.layout.width);
                      setLeadingWidth((prev) => (prev === w ? prev : w));
                    }}
                  >
                    {backButton}
                  </View>
                  {/* Invisible but in-flow: reserves the title's height/width
                      so a screen with no back button/actions doesn't
                      collapse the row to zero height. */}
                  <View style={{ opacity: 0 }} pointerEvents="none">
                    {titleOrSearch}
                  </View>
                </View>

                <View
                  style={styles.trailing}
                  onLayout={(e: LayoutChangeEvent) => {
                    const w = Math.floor(e.nativeEvent.layout.width);
                    setActionsWidth((prev) => (prev === w ? prev : w));
                  }}
                >
                  <ScreenActionsRow
                    actions={actions}
                    module={config.module}
                    md={md}
                    hasSearch={hasSearch}
                    searchTakeover={dedicatedSearch}
                    searchExpanded={ctx.isSearchExpanded}
                    onSearchPress={() =>
                      ctx.setSearchExpanded(!ctx.isSearchExpanded)
                    }
                    maxWidth={actionsMaxWidth}
                    maxVisible={config.maxVisibleActions}
                    activeTab={ctx.activeTab}
                  />
                  {accessory}
                </View>

                {/* Centered on the row's full width, ignoring siblings —
                    centering inside the flex:1 slot drifts off-true whenever
                    the back button and actions are uneven. Padded by the
                    LARGER of the two sides on BOTH sides, not each side its
                    own width, or it'd still center within a lopsided box. */}
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { paddingHorizontal: Math.max(leadingWidth, actionsWidth) },
                  ]}
                >
                  {titleOrSearch}
                </View>
              </View>
            </MorphingContainer.Item>
            <MorphingContainer.Item value="search">
              <ScreenSearchTakeoverMobile
                width={rowWidth || undefined}
                placeholder={config.search?.placeholder}
                searchExpanded={ctx.isSearchExpanded}
                query={searchDraft}
                onChangeText={setSearchDraft}
                onSubmit={commitSearch}
                onClose={() => ctx.setSearchExpanded(false)}
                hasFilters={hasFilters}
                onOpenFilters={filterAction?.onPress}
              />
            </MorphingContainer.Item>
          </MorphingContainer>
        )}
      </Animated.View>

      {config.headerExtra ? (
        <Animated.View style={[styles.collapsible, extraCollapsibleStyle]}>
          {config.headerExtra}
        </Animated.View>
      ) : null}

      {config.summaryCards ? (
        <Animated.View style={[styles.collapsible, cardsCollapsibleStyle]}>
          {/* Eases open/closed as the active tab gains or loses cards (or
              changes row count), instead of snapping — the cards themselves
              fade in after it opens and out before it closes. */}
          <Animated.View style={[styles.collapsible, cardsAreaStyle]}>
            {summaryCards.shown.length > 0 ? (
              <ScreenSummaryCards
                cards={summaryCards.shown}
                progress={summaryCards.progress}
                collapse={collapse}
                collapseRange={collapseRange}
                compensate={compensateRowTranslateY}
                // Tabs don't collapse headerExtra's height (see
                // animateHeight), so the pill row pins above it too.
                extraHeight={animateHeight ? 0 : headerExtraHeight}
                height={cardsAreaHeight}
              />
            ) : null}
          </Animated.View>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 1,
    width: "100%",
  },
  rowChild: {
    gap: ROW_GAP,
  },
  titleAreaWide: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titleAreaMobile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tabsArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  trailing: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  collapsible: { overflow: "hidden" },
});
