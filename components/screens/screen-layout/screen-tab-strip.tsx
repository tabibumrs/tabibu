import { useEffect, useRef } from "react";
import {
  Pressable,
  Text,
  StyleSheet,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { FlatList } from "react-native-gesture-handler";
import { PILL_MARGIN } from "@/components/ui/floating-tab-bar";
import { cn } from "@/lib/utils";
import type { ScreenTabConfig } from "@/types/screen-layout";
import { MD_MAX_WIDTH } from "./constants";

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

const GAP = 4;
// A rough guess for a tab's width before it's actually been laid out and
// measured — only ever used for the very first scrollToIndex, before any
// entry in `widths` below is populated.
const FALLBACK_WIDTH = 80;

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

  const listRef = useRef<FlatList<ScreenTabConfig>>(null);
  // Each tab's measured width, by id — feeds getItemLayout so
  // `scrollToIndex` can jump straight to any tab in one O(1) calculation.
  // Without this, FlatList has to fall back to rendering (and visibly
  // scrolling through) every tab between the current position and the
  // target just to measure them on the way — which is exactly the bug
  // this replaces (see conversation: two different scrollTo-based
  // approaches on a plain ScrollView both still crawled past every tab).
  const widths = useRef<Record<string, number>>({});

  const getItemLayout = (
    data: ArrayLike<ScreenTabConfig> | null | undefined,
    index: number,
  ) => {
    let offset = 0;
    for (let i = 0; i < index; i++) {
      const id = data?.[i]?.id;
      offset +=
        (id ? (widths.current[id] ?? FALLBACK_WIDTH) : FALLBACK_WIDTH) + GAP;
    }
    const id = data?.[index]?.id;
    const length = id ? (widths.current[id] ?? FALLBACK_WIDTH) : FALLBACK_WIDTH;
    return { length, offset, index };
  };

  useEffect(() => {
    const index = tabs.findIndex((t) => t.id === activeTab);
    if (index < 0) return;
    listRef.current?.scrollToIndex({
      index,
      animated: false,
      viewPosition: 0.5,
    });
  }, [activeTab, tabs]);

  return (
    <FlatList
      ref={listRef}
      data={tabs}
      keyExtractor={(tab) => tab.id}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      // Short lists (a handful of tabs) — mount every pill up front so
      // every width lands in `widths` before the first scrollToIndex,
      // rather than relying on FlatList's default windowed rendering.
      initialNumToRender={tabs.length}
      getItemLayout={getItemLayout}
      onScrollToIndexFailed={({ index }) => {
        // Only possible on the very first jump, before any width has been
        // measured yet — retry next frame, by which point onLayout below
        // has populated `widths` for the initial render pass.
        requestAnimationFrame(() => {
          listRef.current?.scrollToIndex({
            index,
            animated: false,
            viewPosition: 0.5,
          });
        });
      }}
      className="self-center overflow-hidden grow-0 rounded-full h-8"
      style={{
        maxWidth,
        marginHorizontal: wide ? 0 : 4,
      }}
      contentContainerStyle={styles.content}
      renderItem={({ item: tab }) => {
        const isActive = tab.id === activeTab;
        return (
          <Pressable
            onPress={() => onTabChange(tab.id)}
            onLayout={(e: LayoutChangeEvent) => {
              widths.current[tab.id] = e.nativeEvent.layout.width;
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
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: GAP, alignItems: "center" },
});
