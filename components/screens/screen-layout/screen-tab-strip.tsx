import { useEffect, useRef } from "react";
import {
  ScrollView,
  Pressable,
  Text,
  StyleSheet,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
} from "react-native";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { cn } from "@/lib/utils";
import type { ScreenTabConfig } from "@/types/screen-layout";
import { TAB_STRIP_H, MD_MAX_WIDTH, SCROLL_MARGIN } from "./constants";

interface ScreenTabStripProps {
  tabs: ScreenTabConfig[];
  activeTab: string;
  onTabChange: (id: string) => void;
  /** Wide-header (md+) rendering — centered column, capped width, no side margin. */
  wide?: boolean;
  /**
   * md+ only — genuine remaining space after title/actions, measured by
   * ScreenHeaderRow. Falls back to MD_MAX_WIDTH before the first
   * measurement lands. tabsArea's own overflow:hidden clips regardless,
   * but this makes the strip's own width (and therefore its scroll
   * behavior) actually correct rather than just hard-clipped.
   */
  maxWidth?: number;
}

export function ScreenTabStrip({
  tabs,
  activeTab,
  onTabChange,
  wide,
  maxWidth: maxWidthProp,
}: ScreenTabStripProps) {
  const { width } = useWindowDimensions();
  // marginHorizontal alone doesn't cap a ScrollView's width — it only adds
  // space beyond whatever width the content wants, so a wide tab set can
  // still overflow past the screen edge. Cap explicitly against the actual
  // window width instead.
  const maxWidth = wide
    ? (maxWidthProp ?? MD_MAX_WIDTH)
    : width - PILL_MARGIN * 3.5;

  const scrollRef = useRef<ScrollView>(null);
  // Plain refs, not state — these only ever feed an imperative scrollTo
  // call, so there's nothing worth re-rendering for.
  const tabLayouts = useRef<Record<string, { x: number; width: number }>>({});
  const scrollX = useRef(0);
  const viewportWidth = useRef(0);

  useEffect(() => {
    const layout = tabLayouts.current[activeTab];
    if (!layout || viewportWidth.current === 0) return;
    const viewStart = scrollX.current;
    const viewEnd = viewStart + viewportWidth.current;
    if (layout.x < viewStart + SCROLL_MARGIN) {
      scrollRef.current?.scrollTo({
        x: Math.max(0, layout.x - SCROLL_MARGIN),
        animated: true,
      });
    } else if (layout.x + layout.width > viewEnd - SCROLL_MARGIN) {
      scrollRef.current?.scrollTo({
        x: layout.x + layout.width - viewportWidth.current + SCROLL_MARGIN,
        animated: true,
      });
    }
  }, [activeTab]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      className="self-center overflow-hidden grow-0"
      style={{
        height: TAB_STRIP_H,
        maxWidth,
        marginHorizontal: wide ? 0 : 4,
      }}
      contentContainerStyle={styles.content}
      onLayout={(e: LayoutChangeEvent) => {
        viewportWidth.current = e.nativeEvent.layout.width;
      }}
      onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
        scrollX.current = e.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={16}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onTabChange(tab.id)}
            onLayout={(e: LayoutChangeEvent) => {
              tabLayouts.current[tab.id] = {
                x: e.nativeEvent.layout.x,
                width: e.nativeEvent.layout.width,
              };
            }}
            className={cn(
              "h-8 items-center justify-center rounded-full px-4",
              isActive && "bg-primary",
            )}
          >
            <Text
              className={cn(
                "text-sm font-semibold",
                isActive ? "text-primary-foreground" : "text-muted-foreground",
              )}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 4, alignItems: "center" },
});
