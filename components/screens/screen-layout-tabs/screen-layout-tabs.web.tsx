import {
  Children,
  isValidElement,
  useState,
  useEffect,
  type ReactElement,
  type ReactNode,
} from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { duration } from "@/components/ui/animate";
import {
  ScreenTabStrip,
  TAB_STRIP_H,
} from "@/components/screens/screen-layout/screen-tab-strip";
import {
  ScreenTopBar,
  TOP_BAR_H,
} from "@/components/screens/screen-layout/screen-top-bar";
import { ScreenSummaryCards } from "@/components/screens/screen-layout/screen-summary-cards";
import {
  ScreenLayoutContext,
  type ScreenLayoutContextValue,
} from "@/components/screens/screen-layout/screen-layout-context";
import { MODULES } from "@/lib/modules";
import type { ScreenLayoutConfig } from "@/types/screen-layout";

const HEADER_TOP_EXTRA = 10;

interface ScreenLayoutTabsProps {
  config: ScreenLayoutConfig;
  children: ReactElement | ReactElement[];
}

export function ScreenLayoutTabs({ config, children }: ScreenLayoutTabsProps) {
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

  const { md } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const pinned = useUIStore((s) => s.sidebarPinned);
  const colorScheme = useColorScheme() ?? "light";

  const headerBgPalette = config.headerBackgroundColor ?? {
    light: "#F7F7F8",
    dark: "#0A0A0B",
  };
  const headerBgColor = headerBgPalette[colorScheme];

  const hPad = md ? 32 : 16;
  const targetPaddingLeft = (md ? (pinned ? 260 : 72) : 0) + hPad;
  const paddingLeftSV = useSharedValue(targetPaddingLeft);
  useEffect(() => {
    paddingLeftSV.value = withTiming(targetPaddingLeft, { duration: duration.ui });
  }, [targetPaddingLeft, paddingLeftSV]);
  const padStyle = useAnimatedStyle(() => ({
    paddingLeft: paddingLeftSV.value,
    paddingRight: hPad,
  }));

  const actionIcon =
    config.action?.icon ?? MODULES[config.module]?.quickAction?.sfSymbol;

  const ctx: ScreenLayoutContextValue = {
    activeTab: activeTabName,
    onTabChange: setActiveTabName,
    searchQuery,
    selectedDate,
    setSelectedDate,
    selectedOption,
    setSelectedOption,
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

  return (
    <ScreenLayoutContext.Provider value={ctx}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <Animated.View
          style={[
            padStyle,
            { paddingTop: insets.top + HEADER_TOP_EXTRA, backgroundColor: headerBgColor },
          ]}
        >
          <ScreenTopBar
            title={config.title}
            subtitle={config.subtitle}
            action={config.action}
            actionIcon={actionIcon}
            topBarRight={config.topBarRight}
            onSearchChange={setSearchQuery}
            onSelectChange={setSelectedOption}
          />

          {config.headerExtra ? (
            <View style={{ overflow: "hidden" }}>{config.headerExtra}</View>
          ) : null}

          {(config.summaryCards?.length ?? 0) > 0 ? (
            <View style={{ paddingVertical: 8 }}>
              <ScreenSummaryCards cards={config.summaryCards!} />
            </View>
          ) : null}
        </Animated.View>

        {/* Tab strip */}
        <Animated.View
          style={[padStyle, { height: TAB_STRIP_H, backgroundColor: headerBgColor }]}
        >
          <ScreenTabStrip
            tabs={config.tabs!}
            activeTab={activeTabName}
            onTabChange={setActiveTabName}
          />
        </Animated.View>

        {/* Active tab content */}
        <View style={{ flex: 1 }}>{activeContent}</View>
      </View>
    </ScreenLayoutContext.Provider>
  );
}
