import { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  Platform,
  type ViewStyle,
  type LayoutChangeEvent,
} from "react-native";
import { router } from "expo-router";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import {
  partialRange,
  TOP_BAR_H,
  ACTION_BTN_SIZE,
  ROW_GAP,
  TABS_MIN_WIDTH,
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
import { useScreenLayout } from "./screen-layout-context";
import { toFilterQueryParams } from "@/lib/forms";
import type {
  ScreenActionConfig,
  ScreenLayoutConfig,
  ScreenTabConfig,
} from "@/types/screen-layout";
import { AdaptiveView } from "@/components/ui/adaptive-view";

export interface ScreenHeaderRowTabsSlot {
  tabs: ScreenTabConfig[];
  activeTab: string;
  onTabPress: (name: string) => void;
}

interface ScreenHeaderRowProps {
  config: ScreenLayoutConfig;
  /**
   * The raw, un-normalized shared value driving collapse — pass it straight
   * through from its source (ParallaxScrollView's `progress`, or the tab
   * view library's own `top`). Never wrap it in useDerivedValue here: a
   * derived value chained off a library-owned shared value (e.g.
   * react-native-collapsible-tab-view's `top`) can create a feedback loop
   * where a style update triggers a layout pass that feeds back into the
   * source value, jittering the whole header. `collapseRange` describes
   * this value's own [expanded, collapsed] range so every interpolate call
   * normalizes it inline instead.
   */
  collapse: SharedValue<number>;
  collapseRange: [number, number];
  cardsAreaHeight: number;
  onSearchChange?: (q: string) => void;
  /** Present only for ScreenLayoutTabs; when set and `md`, tabs render centered in the title row. */
  tabsSlot?: ScreenHeaderRowTabsSlot;
  style?: ViewStyle;
  /**
   * Whether headerExtra/summaryCards should also animate `height` as they
   * collapse (in addition to opacity, which always animates). Only safe for
   * a `collapse` value that isn't itself derived from layout — the plain
   * ScreenLayout's `progress` comes straight from raw scroll offset, so its
   * own sticky-header container (which independently owns clipping this
   * content via its own height+overflow:hidden) needs the inner content to
   * shrink in visual sync. The tabs layout's `top` is owned by
   * react-native-collapsible-tab-view and reflects header layout — animating
   * height here too creates a feedback loop (a layout pass changes `top`,
   * which changes the height style, which changes layout again), jittering
   * the whole header. That outer container already handles the shrink+clip
   * on its own, so opacity alone is correct there. @default false
   */
  animateHeight?: boolean;
  /**
   * Counter-translate just the row (title/tabs/actions) by `-collapse.value`
   * so it stays visually pinned while the rest of the header (gradient,
   * headerExtra, summaryCards) still slides away normally. Only meaningful
   * when `collapse` is react-native-collapsible-tab-view's own `top`: that
   * library applies a real translateY to the entire header block (see
   * Container.js's `headerTranslateY`/`stylez`) as you scroll, dragging
   * every child — including the row — up with it. ParallaxScrollView's
   * sticky header (the plain ScreenLayout's `progress`) never translates its
   * container at all (it shrinks height with a fixed top edge instead), so
   * the row already stays put there with no compensation needed. @default false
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

  // Content-gated, not just config.filters truthy — a screen mid-fetch
  // (options not loaded yet) shouldn't show a button that opens an empty
  // sheet. Resolving off the active tab means this is naturally per-tab:
  // switching to a tab whose entry has no filters hides the button with no
  // extra logic. order:0 plus ScreenActionsRow's own sort (not array
  // position here) is what guarantees it renders first.
  const activeFilters = config.filters?.[ctx.activeTab];
  // The well-known free-text search param, same convention as "sort"/
  // "order" — its presence in the active tab's own filter catalog means
  // search works with no config.search declared at all: the button/
  // takeover render automatically, writing straight into that tab's
  // filterValues (see handleSearchChange below) so the typed text persists
  // per tab the same way the rest of a tab's applied filters already do,
  // with no separate tab-switch handling needed. A screen that explicitly
  // declares config.search is opting into its own search logic instead —
  // that always wins over the auto-detected path, even if a "query" filter
  // also happens to exist. A caller that hides "query" via fieldOverrides
  // (e.g. a per-patient Visits tab, where the backend's shared filter
  // catalog includes a free-text "query" field that makes no sense once the
  // patient is already implied) is opting back out of auto-detection for
  // that same reason — the override must suppress the button, not just the
  // sheet's own field.
  const hasQueryFilter = (activeFilters?.options ?? []).some(
    (o) => o.field === "query" && !activeFilters?.fieldOverrides?.query?.hidden,
  );
  const useFilterQueryRouting = config.search == null && hasQueryFilter;
  const hasSearch = config.search != null || hasQueryFilter;
  const showTakeover = hasSearch && ctx.isSearchExpanded;
  // Dedicated-search screens (config.search.takeover) get their own
  // always-visible pill icon (see ScreenActionsRow's `searchTakeover` prop).
  // Everywhere else, search is just another action — folded into the same
  // list/overflow treatment as the rest, not artificially pinned ahead of
  // them (see ScreenSearchConfig.takeover's own doc comment for why).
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
        onPress: () => ctx.setFilterExpanded(true),
      }
    : null;
  const actions = [
    ...(filterAction ? [filterAction] : []),
    ...(searchAction ? [searchAction] : []),
    ...(config.actions ?? []),
  ];

  // Fully faded out well before the row finishes collapsing, so headerExtra/
  // summaryCards are already invisible by the time they'd otherwise scroll
  // up into (and paint over/under) the now-pinned row — see
  // compensateRowTranslateY's doc comment for why they keep sliding while
  // the row doesn't.
  const fadeRange = partialRange(collapseRange, 0.35);
  const extraCollapsibleStyle = useAnimatedStyle(() => ({
    height: animateHeight
      ? interpolate(collapse.value, collapseRange, [
          config.headerExtraHeight ?? 0,
          0,
        ])
      : undefined,
    opacity: interpolate(
      collapse.value,
      fadeRange,
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));
  const cardsCollapsibleStyle = useAnimatedStyle(() => ({
    height: animateHeight
      ? interpolate(collapse.value, collapseRange, [cardsAreaHeight, 0])
      : undefined,
    opacity: interpolate(
      collapse.value,
      fadeRange,
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));
  const rowCompensateStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: compensateRowTranslateY ? -collapse.value : 0 }],
  }));

  const activeFilterValues = ctx.filterValues[ctx.activeTab];
  const searchQueryValue = useFilterQueryRouting
    ? ((activeFilterValues?.query as string | undefined) ?? "")
    : ctx.searchQuery;

  // Typing only updates this local draft — nothing is applied/URL-synced
  // until the user explicitly submits (search/return key), matching
  // returnKeyType="search" on both takeover inputs. Re-synced from the
  // committed value on tab switch (or any other external change) so an
  // abandoned in-progress draft never leaks into a different tab.
  const [searchDraft, setSearchDraft] = useState(searchQueryValue);
  useEffect(() => setSearchDraft(searchQueryValue), [searchQueryValue]);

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

  const backButton = config.showBack ? (
    <BackButtonPill backLabel={config.backLabel} />
  ) : null;

  const titleOrSearch = md ? (
    showTakeover ? (
      <ScreenSearchTakeoverWide
        placeholder={config.search?.placeholder}
        query={searchDraft}
        onChangeText={setSearchDraft}
        onSubmit={commitSearch}
        onClose={() => ctx.setSearchExpanded(false)}
      />
    ) : (
      <ScreenTitleWide title={config.title} subtitle={config.subtitle} />
    )
  ) : (
    <ScreenTitleMobile
      title={config.title}
      subtitle={config.subtitle}
      collapse={collapse}
      collapseRange={collapseRange}
      className={!md && !config.showBack ? "pl-11" : ""}
    />
  );

  const hasTabsSlot = md && !!tabsSlot && tabsSlot.tabs.length > 0;

  // Actions get whatever's left after the title and a minimum tabs
  // reservation — tabs should dominate available width on md+, actions
  // stay compact and only overflow to the ellipsis when genuinely tight.
  // Uses a fixed reservation (not the actions row's own measured width —
  // see tabsMaxWidth below) since this is what DECIDES how many action
  // buttons render in the first place; it can't depend on their own
  // resulting size without a circular dependency.
  const actionsMaxWidth =
    rowWidth === 0
      ? undefined // no measurement yet — ScreenActionsRow falls back to "show all"
      : hasTabsSlot
        ? Math.max(
            ACTION_BTN_SIZE,
            rowWidth - titleWidth - TABS_MIN_WIDTH - ROW_GAP * 3.5,
          )
        : Math.max(ACTION_BTN_SIZE, rowWidth - titleWidth - ROW_GAP);

  // Tab strip's own cap uses the ACTIONS PILL'S ACTUAL rendered width
  // (measured after it renders, not the reservation above) — this is what
  // was missing: flex:1 + overflow:hidden clips the tab strip to whatever
  // box it's given, but ScreenTabStrip's own maxWidth prop still needs to
  // be genuinely correct for it to size/scroll properly rather than just
  // getting hard-clipped at an arbitrary boundary. Settles over two
  // renders: first pass uses the tabs' own default cap (actionsWidth
  // still 0), second pass corrects once the actions pill has measured.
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
        {!md && showTakeover ? (
          <ScreenSearchTakeoverMobile
            placeholder={config.search?.placeholder}
            query={searchDraft}
            onChangeText={setSearchDraft}
            onSubmit={commitSearch}
            onClose={() => ctx.setSearchExpanded(false)}
          />
        ) : (
          <>
            <View
              style={[styles.rowChild]}
              className="flex-row items-center justify-between w-[87%] md:w-auto"
            >
              <View
                style={md ? styles.titleAreaWide : styles.titleAreaMobile}
                onLayout={(e: LayoutChangeEvent) => {
                  const w = Math.floor(e.nativeEvent.layout.width);
                  setTitleWidth((prev) => (prev === w ? prev : w));
                }}
              >
                {backButton}
                {titleOrSearch}
              </View>

              {hasTabsSlot ? (
                <View className="relative border border-border overflow-hidden flex items-center justify-center rounded-full px-1.5">
                  <AdaptiveView
                    style={StyleSheet.absoluteFillObject}
                    blurIntensity={80}
                    activate={Platform.OS !== "android"}
                    className="bg-card"
                    glassEffect="regular"
                    opacity={1}
                  />
                  <ScreenTabStrip
                    wide
                    maxWidth={tabsMaxWidth}
                    tabs={tabsSlot!.tabs}
                    activeTab={tabsSlot!.activeTab}
                    onTabChange={tabsSlot!.onTabPress}
                  />
                </View>
              ) : null}
            </View>

            <View
              style={{ flexShrink: 0 }}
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
                onSearchPress={() => ctx.setSearchExpanded(true)}
                maxWidth={actionsMaxWidth}
                maxVisible={config.maxVisibleActions}
                activeTab={ctx.activeTab}
              />
            </View>
          </>
        )}
      </Animated.View>

      {config.headerExtra ? (
        <Animated.View style={[styles.collapsible, extraCollapsibleStyle]}>
          {config.headerExtra}
        </Animated.View>
      ) : null}

      {(config.summaryCards?.length ?? 0) > 0 ? (
        <Animated.View style={[styles.collapsible, cardsCollapsibleStyle]}>
          <View style={styles.cardsContainer}>
            <ScreenSummaryCards cards={config.summaryCards!} />
          </View>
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
  collapsible: { overflow: "hidden" },
  cardsContainer: { paddingVertical: 8 },
});
