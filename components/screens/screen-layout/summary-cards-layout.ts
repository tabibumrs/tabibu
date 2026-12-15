import { useEffect, useState } from "react";
import {
  runOnJS,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { duration, easing } from "@/components/ui/animate";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import type {
  ScreenLayoutConfig,
  SummaryCardConfig,
} from "@/types/screen-layout";
import {
  CARD_GAP,
  CARD_H,
  CARDS_PADDING,
  PILL_ROW_H,
  PILL_ROW_TUCK,
} from "./constants";

const NO_CARDS: SummaryCardConfig[] = [];

/** The summary cards to show for `activeTab` — the shared list when
 * `summaryCards` is an array, else that tab's own entry ("" for a screen
 * without tabs). */
export function resolveSummaryCards(
  config: Pick<ScreenLayoutConfig, "summaryCards">,
  activeTab: string,
): SummaryCardConfig[] {
  const cards = config.summaryCards;
  if (!cards) return NO_CARDS;
  if (Array.isArray(cards)) return cards;
  return cards[activeTab] ?? NO_CARDS;
}

/**
 * Columns, rows and pixel height of the summary-card area — the one place
 * the header's expanded height and the rendered grid both read, so they can
 * never disagree. Two columns on a phone; on md+ the cards share one row up
 * to four, or five when there are exactly five (Billing's statuses).
 * `collapsedHeight` is what the area adds to the collapsed header: the
 * pill row the cards shrink into (screen-summary-cards.tsx), less the part
 * of it tucked up into the title bar — 0 without cards.
 */
export function useSummaryCardsLayout(cards: SummaryCardConfig[]) {
  const { md } = useBreakpoint();
  const count = cards.length;
  const columns = !md ? 2 : count === 5 ? 5 : Math.max(1, Math.min(count, 4));
  const rows = count > 0 ? Math.ceil(count / columns) : 0;
  const height =
    rows > 0 ? CARDS_PADDING + rows * CARD_H + (rows - 1) * CARD_GAP : 0;
  const collapsedHeight = count > 0 ? PILL_ROW_H - PILL_ROW_TUCK : 0;
  return { columns, rows, height, collapsedHeight };
}

export interface SummaryCardsTransition {
  /** The cards on screen — lags the active tab's while the old set leaves. */
  shown: SummaryCardConfig[];
  /** 0 → 1 as `shown` enters, back to 0 as it leaves; each card reads its
   * own staggered slice of it (screen-summary-cards.tsx). */
  progress: SharedValue<number>;
}

/** Cards' identity — switching to a tab with a different set changes it; a
 * value update within the same set (data loading in) doesn't. */
function cardsKey(cards: SummaryCardConfig[]): string {
  return cards.map((c) => c.id).join("|");
}

/**
 * Sequences a change of summary-card set (another tab, or none): the
 * current cards fade and drop away first, *then* the new set replaces them
 * and rises in. Together with the header row's animated card-area height:
 * cards → none fades the cards, then closes the area; none → cards opens
 * the area, then raises the cards into it. Owned by the layout, not the grid, because the header's
 * height must follow the cards actually on screen — sizing from the target
 * tab instead would collapse the header before the outgoing cards had faded,
 * clipping their exit. Same-set updates swap in immediately, no animation.
 */
export function useSummaryCardsTransition(
  cards: SummaryCardConfig[],
): SummaryCardsTransition {
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(cards);
  const progress = useSharedValue(cards.length > 0 ? 1 : 0);
  const nextKey = cardsKey(cards);
  const shownKey = cardsKey(shown);

  if (nextKey === shownKey && shown !== cards) setShown(cards);

  useEffect(() => {
    if (nextKey === shownKey) return;
    // Coming from no cards, the header's card area first has to open (it
    // animates its height to the new set — screen-header-row.tsx), so the
    // cards wait for most of that before rising into the space.
    const fromEmpty = shown.length === 0;
    const swap = () => {
      setShown(cards);
      if (cards.length > 0) {
        progress.value = withDelay(
          fromEmpty ? duration.fast : 0,
          withTiming(1, { duration: duration.normal, easing: easing.easeOut }),
        );
      }
    };
    if (reducedMotion || fromEmpty) {
      progress.value = 0;
      swap();
      return;
    }
    progress.value = withTiming(
      0,
      { duration: duration.fast, easing: easing.easeIn },
      (finished) => {
        "worklet";
        if (finished) runOnJS(swap)();
      },
    );
    // `cards`/`shown` are tracked through their keys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextKey, shownKey, reducedMotion]);

  return { shown, progress };
}
