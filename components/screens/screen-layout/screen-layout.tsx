import { useState, type ReactNode } from "react";
import { View } from "react-native";
import ParallaxScrollView from "@/components/ui/parallax-scroll-view/parallax-scroll-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { ScreenHeader } from "./screen-header";
import { TOP_BAR_H } from "./screen-top-bar";
import { TAB_STRIP_H } from "./screen-tab-strip";
import type { ScreenLayoutConfig } from "./types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ScreenLayoutContext,
  type ScreenLayoutContextValue,
} from "./screen-layout-context";

// Derived from SummaryCard: padding(28) + header(24) + 2×gap(6) + value(28) + footer(16) = 108
const CARD_H = 120;
const CARD_GAP = 12;
const CARDS_PADDING = 16;
const HEADER_TOP_EXTRA = 10;

interface ScreenLayoutProps {
  config: ScreenLayoutConfig;
  children: ReactNode;
  activeTab?: string;
  onTabChange?: (id: string) => void;
}

export function ScreenLayout({
  config,
  children,
  activeTab: controlledTab,
  onTabChange: controlledOnTabChange,
}: ScreenLayoutProps) {
  const { select, md } = useBreakpoint();
  const [internalTab, setInternalTab] = useState(config.tabs?.[0]?.id ?? "");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [selectedOption, setSelectedOption] = useState(
    config.topBarRight?.type === "select"
      ? (config.topBarRight.options?.[0]?.value ?? "")
      : "",
  );
  const insets = useSafeAreaInsets();

  const activeTab = controlledTab ?? internalTab;
  const onTabChange = controlledOnTabChange ?? setInternalTab;

  const hasTabs = (config.tabs?.length ?? 0) > 0;
  const cardCount = config.summaryCards?.length ?? 0;
  const columns = select({ xs: 2, md: 4 }) ?? 2;
  const cardRows = cardCount > 0 ? Math.ceil(cardCount / columns) : 0;

  // n cards × CARD_H + (n−1) gaps + container padding.
  // The last row has no trailing gap, so total = n×120 + 4, not n×120 + 16.
  const cardsAreaHeight =
    cardRows > 0
      ? CARDS_PADDING + cardRows * CARD_H + (cardRows - 1) * CARD_GAP
      : 0;

  const expandedHeight =
    TOP_BAR_H +
    cardsAreaHeight +
    (hasTabs ? TAB_STRIP_H : 0) +
    insets.top +
    HEADER_TOP_EXTRA +
    (config.headerExtraHeight ?? 0);
  const collapsedHeight =
    TOP_BAR_H + (hasTabs ? TAB_STRIP_H : 0) + insets.top + HEADER_TOP_EXTRA;

  // Clean, flat hero that matches the page surface — no decorative image.
  const headerBackgroundColor = config.headerBackgroundColor ?? {
    light: "#F7F7F8",
    dark: "#0A0A0B",
  };

  const ctx: ScreenLayoutContextValue = {
    activeTab,
    onTabChange,
    searchQuery,
    selectedDate,
    setSelectedDate,
    selectedOption,
    setSelectedOption,
  };

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <ParallaxScrollView
        sticky
        expandedHeight={expandedHeight}
        collapsedHeight={collapsedHeight}
        headerBackgroundColor={headerBackgroundColor}
        headerImage={
          <ScreenHeader
            config={config}
            cardsAreaHeight={cardsAreaHeight}
            activeTab={activeTab}
            onTabChange={onTabChange}
            onSearchChange={setSearchQuery}
            onSelectChange={setSelectedOption}
          />
        }
      >
        <View
          style={{
            flex: 1,
            paddingLeft: md ? 72 : 0,
            paddingBottom: md ? 0 : 80,
          }}
        >
          {children}
        </View>
      </ParallaxScrollView>
    </ScreenLayoutContext.Provider>
  );
}
