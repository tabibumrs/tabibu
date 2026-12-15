import React, { memo, useMemo } from "react";
import { StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import { AreaChart, BarChart, LiveLineChart } from "@/components/ui/charts";
import { Glass } from "@/components/ui/glass";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor, type ColorToken } from "@/hooks/use-theme-color";
import { withAlpha } from "@/lib/color";
import { cn } from "@/lib/utils";
import type {
  SummaryCardColor,
  SummaryCardConfig,
} from "@/types/screen-layout";
import {
  CARD_H,
  CARD_RADIUS,
  PILL_GAP,
  PILL_HEIGHT,
  PILL_ICON_SCALE,
  PILL_PAD_X,
  PILL_ROW_H,
  PILL_ROW_TUCK,
  PILL_VALUE_SCALE,
} from "./constants";

/** The mini chart's box, bottom-right of the card. */
const CHART_W = 72;
const CHART_H = 28;

/** Card padding, icon chip and figure row — where the icon and the figure
 * sit in the full card (the layout `justify-between` gave them before:
 * rows of 32 / 36 / 28 spread over CARD_H − 2×PAD). */
const PAD = 16;
const ICON = 32;
const FIGURE_H = 36;
const FIGURE_Y = PAD + ICON + (CARD_H - 2 * PAD - ICON - FIGURE_H - 28) / 2;
/** Space between the icon and the figure inside a pill. */
const PILL_ICON_GAP = 6;
const PILL_PAD_RIGHT = 12;

/** How far a card travels while entering/leaving on a tab switch. */
const TRAVEL = 10;
/** Share of the entrance each later card waits before starting. */
const STAGGER = 0.12;
/** The first part of the collapse, over which the card's secondary text
 * (label, subtitle, badge, chart) fades — the share the mobile title's
 * subtitle uses (screen-title.tsx). */
const DETAILS_FADE = 0.4;

const TOKENS = new Set<string>([
  "background",
  "foreground",
  "card",
  "card-foreground",
  "muted",
  "muted-foreground",
  "border",
  "input",
  "primary",
  "primary-foreground",
  "primary-hover",
  "ring",
  "accent",
  "accent-foreground",
  "secondary",
  "secondary-foreground",
  "success",
  "success-foreground",
  "success-soft",
  "warning",
  "warning-foreground",
  "warning-soft",
  "danger",
  "danger-foreground",
  "danger-soft",
  "info",
  "info-foreground",
  "info-soft",
  "neutral",
  "neutral-foreground",
  "neutral-soft",
  "destructive",
  "destructive-foreground",
]);

/** A theme token resolves through the theme; anything else is a raw colour. */
function useCardColor(
  color: SummaryCardColor | undefined,
  fallback: ColorToken,
) {
  const isToken = !color || TOKENS.has(color);
  const resolved = useThemeColor(
    (isToken ? (color ?? fallback) : fallback) as ColorToken,
  );
  return isToken ? resolved : color!;
}

/** A pill's width for a figure `figureWidth` wide (unscaled). */
export function pillWidthFor(hasIcon: boolean, figureWidth: number): number {
  const icon = hasIcon ? ICON * PILL_ICON_SCALE + PILL_ICON_GAP : 0;
  return PILL_PAD_X + icon + figureWidth * PILL_VALUE_SCALE + PILL_PAD_RIGHT;
}

/**
 * What a card needs to morph — all read on the UI thread, so scrolling never
 * re-renders a card.
 */
export interface SummaryCardMotion {
  /** The header's raw collapse driver and its [expanded, collapsed] range,
   * passed through un-derived (see screen-header-row.tsx). */
  collapse: SharedValue<number>;
  collapseRange: [number, number];
  /** The header slides as a block (collapsible-tab-view's `top`): pin the
   * pill row under the title row by countering it, as the row itself is. */
  compensate: boolean;
  /** Height of `headerExtra` above the cards when it doesn't collapse with
   * the header (tabs) — the pill row pins above it too. */
  extraHeight: number;
  /** Tab-switch enter/exit, 0 → 1 (useSummaryCardsTransition). */
  progress: SharedValue<number>;
  /** Every pill's width, in card order — the row's x positions are their
   * running sum. */
  pillWidths: SharedValue<number[]>;
}

/** 0 expanded → 1 collapsed, from the raw driver. */
function collapseT(value: number, range: [number, number]): number {
  "worklet";
  return interpolate(value, range, [0, 1], Extrapolation.CLAMP);
}

/**
 * SummaryCard — one headline number in a screen's header: a tinted icon and
 * its label, the value large with a small unit, how it moved (a badge whose
 * tone `invertChange` flips for metrics where up is bad), and an optional
 * mini chart. Rendered at exactly CARD_H, which the header's expanded height
 * is computed from.
 *
 * As the header collapses it shrinks — procedurally with the scroll, the
 * way the mobile title scales — from its grid slot into a pill (icon +
 * figure) in the row the cards share once collapsed. The icon and the
 * figure are the same views throughout, scaled down and carried to their
 * place in the pill; the label, subtitle, badge and chart fade over the
 * first part of the collapse. The surface is Glass, so on iOS 26 the pills
 * read as glass. Glass must never fade (it stops rendering — see
 * glass.tsx), so the tab-switch exit scales the card away instead and
 * opacity only ever moves on the content.
 */
export const SummaryCard = memo(function SummaryCard({
  card,
  index,
  x,
  y,
  width,
  motion,
  onFigureWidth,
}: {
  card: SummaryCardConfig;
  index: number;
  /** The card's slot in the expanded grid. */
  x: number;
  y: number;
  width: number;
  motion: SummaryCardMotion;
  /** Reports the figure's unscaled width, for the pill row's layout. */
  onFigureWidth: (index: number, width: number) => void;
}) {
  return card.useLive ? (
    <LiveSummaryCard
      card={card}
      useLive={card.useLive}
      index={index}
      x={x}
      y={y}
      width={width}
      motion={motion}
      onFigureWidth={onFigureWidth}
    />
  ) : (
    <MorphingCard
      card={card}
      index={index}
      x={x}
      y={y}
      width={width}
      motion={motion}
      onFigureWidth={onFigureWidth}
    />
  );
});

type CardProps = React.ComponentProps<typeof MorphingCard>;

/** Subscribes through the card's own hook, so per-second figures only
 * re-render this card. */
function LiveSummaryCard({
  useLive,
  card,
  ...rest
}: CardProps & { useLive: NonNullable<SummaryCardConfig["useLive"]> }) {
  const live = useLive();
  return <MorphingCard card={{ ...card, ...live }} {...rest} />;
}

function MorphingCard({
  card,
  index,
  x,
  y,
  width,
  motion,
  onFigureWidth,
}: {
  card: SummaryCardConfig;
  index: number;
  x: number;
  y: number;
  width: number;
  motion: SummaryCardMotion;
  onFigureWidth: (index: number, width: number) => void;
}) {
  const backgroundColor = useThemeColor("card");
  const iconColor = useCardColor(card.iconColor, "primary");
  const iconBackgroundRaw = useCardColor(card.iconBackground, "primary");
  const chartColor = useCardColor(
    card.chart?.color ?? card.iconColor,
    "primary",
  );
  const iconBackground = card.iconBackground
    ? iconBackgroundRaw
    : withAlpha(iconColor, 0.15);

  const change = card.change;
  const hasChange = change != null && change !== 0;
  const good = card.invertChange ? (change ?? 0) <= 0 : (change ?? 0) >= 0;
  const hasIcon = !!card.icon;

  const value =
    typeof card.value === "number" ? card.value.toLocaleString() : card.value;

  const {
    collapse,
    collapseRange,
    compensate,
    extraHeight,
    progress,
    pillWidths,
  } = motion;
  // Each card enters on its own slice of the shared progress — a stagger
  // without a timer per card.
  const enterStart = Math.min(index * STAGGER, 0.5);

  const containerStyle = useAnimatedStyle(() => {
    const t = collapseT(collapse.value, collapseRange);
    const enter = interpolate(
      progress.value,
      [enterStart, enterStart + 0.5],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const widths = pillWidths.value;
    let pillX = 0;
    for (let i = 0; i < index; i += 1) pillX += (widths[i] ?? 0) + PILL_GAP;
    const pillW = widths[index] ?? 0;
    // Pinned under the title row: where the header slides as a block, the
    // pill row sits as far down the card area as the header has slid up.
    // (Less the tuck: the row rides up into the title bar's empty bottom
    // strip. Without the slide, the header row lifts the area instead.)
    const rowY = compensate
      ? Math.max(0, -collapse.value - extraHeight - PILL_ROW_TUCK)
      : 0;
    const pillY = rowY + (PILL_ROW_H - PILL_HEIGHT) / 2;
    return {
      width: width + (pillW - width) * t,
      height: CARD_H + (PILL_HEIGHT - CARD_H) * t,
      transform: [
        { translateX: x + (pillX - x) * t },
        { translateY: y + (pillY - y) * t + (1 - enter) * TRAVEL },
        // Scaled away, never faded: Glass doesn't come back from opacity 0.
        { scale: Math.max(enter, 0.01) },
      ],
    };
  });

  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [enterStart, enterStart + 0.5],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  const detailsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      collapseT(collapse.value, collapseRange),
      [0, DETAILS_FADE],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  const iconStyle = useAnimatedStyle(() => {
    const t = collapseT(collapse.value, collapseRange);
    const scale = 1 + (PILL_ICON_SCALE - 1) * t;
    const toY = (PILL_HEIGHT - ICON * PILL_ICON_SCALE) / 2;
    return {
      // A rounded square in the card, a circle in the pill.
      borderRadius: 12 + (ICON / 2 - 12) * t,
      transform: [
        { translateX: PAD + (PILL_PAD_X - PAD) * t },
        { translateY: PAD + (toY - PAD) * t },
        { scale },
      ],
    };
  });

  const figureStyle = useAnimatedStyle(() => {
    const t = collapseT(collapse.value, collapseRange);
    const scale = 1 + (PILL_VALUE_SCALE - 1) * t;
    const toX = hasIcon
      ? PILL_PAD_X + ICON * PILL_ICON_SCALE + PILL_ICON_GAP
      : PILL_PAD_X + 4;
    const toY = (PILL_HEIGHT - FIGURE_H * PILL_VALUE_SCALE) / 2;
    return {
      transform: [
        { translateX: PAD + (toX - PAD) * t },
        { translateY: FIGURE_Y + (toY - FIGURE_Y) * t },
        { scale },
      ],
    };
  });

  const onFigureLayout = (e: LayoutChangeEvent) =>
    onFigureWidth(index, pillWidthFor(hasIcon, e.nativeEvent.layout.width));

  return (
    <Animated.View
      style={[styles.container, containerStyle]}
      accessible
      accessibilityLabel={[
        card.title,
        `${value}${card.unit ? ` ${card.unit}` : ""}`,
        hasChange
          ? `${change! > 0 ? "up" : "down"} ${Math.abs(change!)}%`
          : null,
        card.subtitle,
      ]
        .filter(Boolean)
        .join(", ")}
    >
      <Glass
        radius={CARD_RADIUS}
        fallbackClassName="bg-card border border-border"
        style={StyleSheet.absoluteFill}
        // tint={backgroundColor}
      />
      <Animated.View style={[StyleSheet.absoluteFill, contentStyle]}>
        <Animated.View
          pointerEvents="none"
          style={[{ width, height: CARD_H }, detailsStyle]}
        >
          <Text
            className="text-sm text-muted-foreground"
            numberOfLines={1}
            style={[
              styles.label,
              {
                left: hasIcon ? PAD + ICON + 8 : PAD,
                width: width - PAD * 2 - (hasIcon ? ICON + 8 : 0),
              },
            ]}
          >
            {card.title}
          </Text>
          <View
            className="flex-row items-end justify-between gap-2"
            style={[styles.bottomRow, { width: width - PAD * 2 }]}
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-2">
              {hasChange ? (
                <View
                  className={cn(
                    "rounded-full px-2 py-0.5",
                    good ? "bg-success-soft" : "bg-danger-soft",
                  )}
                >
                  <Text
                    className={cn(
                      "text-xs font-semibold tabular-nums",
                      good ? "text-success" : "text-danger",
                    )}
                  >
                    {change! > 0 ? "▲" : "▼"} {Math.abs(change!)}%
                  </Text>
                </View>
              ) : null}
              {card.subtitle ? (
                <Text
                  className="flex-1 text-xs text-muted-foreground"
                  numberOfLines={1}
                >
                  {card.subtitle}
                </Text>
              ) : null}
            </View>
            {card.chart && card.chart.data.length > 1 ? (
              <SummaryCardChart chart={card.chart} color={chartColor} />
            ) : null}
          </View>
        </Animated.View>

        {hasIcon ? (
          <Animated.View
            style={[
              styles.icon,
              { backgroundColor: iconBackground },
              iconStyle,
            ]}
          >
            <IconSymbol name={card.icon as never} size={16} color={iconColor} />
          </Animated.View>
        ) : null}

        <Animated.View
          style={[styles.figure, figureStyle]}
          onLayout={onFigureLayout}
        >
          <Text
            className="text-3xl font-semibold tabular-nums tracking-tight text-foreground"
            numberOfLines={1}
          >
            {value}
          </Text>
          {card.unit ? (
            <Text
              className="ms-1 text-sm text-muted-foreground"
              numberOfLines={1}
            >
              {card.unit}
            </Text>
          ) : null}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** A compact, decorative sparkline — no axes, grid or tooltip. */
function SummaryCardChart({
  chart,
  color,
}: {
  chart: NonNullable<SummaryCardConfig["chart"]>;
  color: string;
}) {
  const rows = useMemo(
    () => (chart.type === "live" ? [] : chart.data.map((v, i) => ({ i, v }))),
    [chart],
  );

  return (
    <View
      style={{ width: CHART_W, height: CHART_H }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {chart.type === "live" ? (
        // Keeps its own clock: the line drifts left between readings rather
        // than jumping a slot each time one arrives.
        <LiveLineChart
          data={chart.data}
          window={chart.window ?? 60}
          yDomain={chart.yDomain}
          compact
          aspectRatio={CHART_W / CHART_H}
          color={color}
        >
          <LiveLineChart.Area color={color} />
          <LiveLineChart.Line color={color} strokeWidth={1.5} />
        </LiveLineChart>
      ) : chart.type === "area" ? (
        <AreaChart
          data={rows}
          xDataKey="i"
          compact
          aspectRatio={CHART_W / CHART_H}
          accessible={false}
        >
          <AreaChart.Area dataKey="v" color={color} />
        </AreaChart>
      ) : (
        <BarChart
          data={rows}
          xDataKey="i"
          compact
          aspectRatio={CHART_W / CHART_H}
          barGap={0.3}
          cornerRadius={2}
          accessible={false}
        >
          <BarChart.Bar dataKey="v" color={color} />
        </BarChart>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    top: 0,
    borderRadius: CARD_RADIUS,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  label: { position: "absolute", top: PAD + (ICON - 20) / 2 },
  bottomRow: {
    position: "absolute",
    left: PAD,
    top: CARD_H - PAD - 28,
    height: 28,
  },
  icon: {
    position: "absolute",
    left: 0,
    top: 0,
    width: ICON,
    height: ICON,
    alignItems: "center",
    justifyContent: "center",
    transformOrigin: "left top",
  },
  figure: {
    position: "absolute",
    left: 0,
    top: 0,
    height: FIGURE_H,
    flexDirection: "row",
    alignItems: "baseline",
    transformOrigin: "left top",
  },
});
