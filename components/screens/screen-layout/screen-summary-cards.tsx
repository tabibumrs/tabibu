import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, type LayoutChangeEvent } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { SummaryCard, type SummaryCardMotion } from "./summary-card";
import { useSummaryCardsLayout } from "./summary-cards-layout";
import { CARD_GAP, CARD_H, CARDS_PADDING, PILL_GAP } from "./constants";
import type { SummaryCardConfig } from "@/types/screen-layout";

/** How collapsed the header must be before the pill row scrolls sideways —
 * short of 1 so a resting header that stops a hair short still counts. */
const ROW_SCROLLABLE_AT = 0.98;

/**
 * The summary cards: a grid while the header is expanded (two columns on a
 * phone, one row on md+ — useSummaryCardsLayout), one horizontally
 * scrollable row of pills once it has collapsed, and in between each card
 * on its own path from its grid slot to its pill slot (summary-card.tsx).
 *
 * Every card is absolutely positioned and driven from the header's collapse
 * value on the UI thread, so scrolling the screen never re-renders a card.
 * The row only becomes scrollable once fully collapsed, and returns to its
 * start as soon as the header begins to expand, so the grid always opens
 * from the left edge.
 */
export function ScreenSummaryCards({
  cards,
  progress,
  collapse,
  collapseRange,
  compensate,
  extraHeight,
  height,
}: {
  cards: SummaryCardConfig[];
  progress: SharedValue<number>;
  collapse: SharedValue<number>;
  collapseRange: [number, number];
  compensate: boolean;
  extraHeight: number;
  /** The expanded card area's height (useSummaryCardsLayout). */
  height: number;
}) {
  const { columns } = useSummaryCardsLayout(cards);
  const [areaWidth, setAreaWidth] = useState(0);
  const [rowWidth, setRowWidth] = useState(0);
  const [rowScrollable, setRowScrollable] = useState(false);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  // Pill widths in card order: the UI thread positions the row from these;
  // the JS total sizes the scroll content. Measured per card id, so a card
  // kept across a tab switch keeps its width, and only re-measured when a
  // figure's text width changes — never while scrolling.
  const pillWidths = useSharedValue<number[]>([]);
  const widthById = useRef(new Map<string, number>());
  const idsKey = cards.map((c) => c.id).join("|");

  const publishWidths = useCallback(() => {
    const widths = idsKey.split("|").map((id) => widthById.current.get(id) ?? 0);
    pillWidths.value = widths;
    setRowWidth(
      widths.reduce((sum, w) => sum + w, 0) +
        PILL_GAP * Math.max(0, widths.length - 1),
    );
  }, [idsKey, pillWidths]);

  // A different set: re-order from what's already measured.
  useEffect(publishWidths, [publishWidths]);

  const onFigureWidth = useCallback(
    (index: number, width: number) => {
      const id = idsKey.split("|")[index];
      if (!id || widthById.current.get(id) === width) return;
      widthById.current.set(id, width);
      publishWidths();
    },
    [idsKey, publishWidths],
  );

  const motion = useMemo<SummaryCardMotion>(
    () => ({ collapse, collapseRange, compensate, extraHeight, progress, pillWidths }),
    // collapseRange is a fresh tuple each render — key it by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collapse, collapseRange[0], collapseRange[1], compensate, extraHeight, progress, pillWidths],
  );

  useAnimatedReaction(
    () =>
      interpolate(collapse.value, collapseRange, [0, 1], Extrapolation.CLAMP) >=
      ROW_SCROLLABLE_AT,
    (collapsed, was) => {
      if (collapsed === was) return;
      runOnJS(setRowScrollable)(collapsed);
      // Back to the start the moment the header starts opening, so the grid
      // unfolds in place rather than from wherever the row was scrolled to.
      if (!collapsed) scrollTo(scrollRef, 0, 0, true);
    },
    [collapseRange[0], collapseRange[1]],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    setAreaWidth((prev) => (prev === w ? prev : w));
  };

  const colWidth =
    areaWidth > 0 ? (areaWidth - CARD_GAP * (columns - 1)) / columns : 0;

  return (
    <Animated.ScrollView
      ref={scrollRef}
      horizontal
      scrollEnabled={rowScrollable}
      showsHorizontalScrollIndicator={false}
      onLayout={onLayout}
      style={styles.scroll}
      contentContainerStyle={{
        width: Math.max(areaWidth, rowWidth),
        height,
      }}
    >
      {colWidth > 0
        ? cards.map((card, i) => (
            <SummaryCard
              key={card.id}
              card={card}
              index={i}
              x={(i % columns) * (colWidth + CARD_GAP)}
              y={CARDS_PADDING / 2 + Math.floor(i / columns) * (CARD_H + CARD_GAP)}
              width={colWidth}
              motion={motion}
              onFigureWidth={onFigureWidth}
            />
          ))
        : null}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  // The cards' own layers clip to their rounded shape; the row itself must
  // not clip the pills' vertical travel.
  scroll: { flexGrow: 0, overflow: "visible" },
});
