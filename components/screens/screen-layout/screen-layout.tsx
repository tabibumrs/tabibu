import { useState, type ReactNode } from "react";
import { View } from "react-native";
import ParallaxScrollView from "@/components/ui/parallax-scroll-view/parallax-scroll-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { ScreenHeader } from "./screen-header";
import { TOP_BAR_H } from "./screen-top-bar";
import { TAB_STRIP_H } from "./screen-tab-strip";
import type { ScreenLayoutConfig } from "./types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const CARD_ROW_H = 120;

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
  const insets = useSafeAreaInsets();

  const activeTab = controlledTab ?? internalTab;
  const onTabChange = controlledOnTabChange ?? setInternalTab;

  const hasTabs = (config.tabs?.length ?? 0) > 0;
  const cardCount = config.summaryCards?.length ?? 0;
  const columns = select({ xs: 2, md: 4 }) ?? 2;
  const cardRows = cardCount > 0 ? Math.ceil(cardCount / columns) : 0;

  const cardsAreaHeight = cardRows * CARD_ROW_H + (cardRows > 0 ? 16 : 0);
  const expandedHeight =
    TOP_BAR_H + cardsAreaHeight + (hasTabs ? TAB_STRIP_H : 0) + insets.top;
  const collapsedHeight = TOP_BAR_H + (hasTabs ? TAB_STRIP_H : 0) + insets.top;

  const headerBackgroundColor = config.headerBackgroundColor ?? {
    light: "#A1CEDC",
    dark: "#1D3D47",
  };

  return (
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
        />
      }
    >
      <View style={{ flex: 1, paddingLeft: md ? 72 : 0, height: 1200 }}>
        {children}
      </View>
    </ParallaxScrollView>
  );
}
