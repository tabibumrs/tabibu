import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { usePlatform } from "@/hooks/use-platform";
import { useThemeColor } from "@/hooks/use-theme-color";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Grid } from "@/components/ui/grid";
import { FloatingPill } from "@/components/ui/floating-pill";
import { springs } from "@/components/ui/animate";
import {
  MOBILE_PILL_H,
  PILL_MARGIN,
  SEARCH_SIZE,
  SIDEBAR_EXPANDED_W,
} from "@/components/ui/floating-tab-bar";
import { expandedMenuHeight, GRID_GAP } from "@/components/ui/linear-tab";
import { useDraftsStore } from "@/store/drafts-store";
import { useUIStore } from "@/store/ui-store";
import { flattenDrafts, type DraftListRow } from "./flatten-drafts";
import { DraftRow } from "./draft-row";
import { cn } from "@/lib/utils";

// Pushes the pill fully below/off the visible area when no drafts exist.
const HIDDEN_OFFSET = 200;
const HEADER_HEIGHT = 44;
const TICK_MS = 1000;
const MAX_EXPANDED_WIDTH = 320;
// expandedMenuHeight(items.length, 1) grows with every draft, unbounded —
// without a cap the pill itself keeps growing right along with it instead
// of the list scrolling internally. ExpandedPanel's Grid has no
// scrollEnabled={false}, so it's scrollable by default (FlatList's own
// default) — capping the *container* height here is what actually turns
// "more drafts" into "scroll for more" instead of "pill fills the screen."
const MAX_EXPANDED_HEIGHT = 270;

/** The expanded panel's contents — split out so its own effect (the
 * same-day relative-time ticker) mounts and unmounts exactly when
 * FloatingPill swaps to/from this render prop, instead of DraftInboxPill
 * trying to track "is the pill expanded" redundantly (that state already
 * lives inside FloatingPill's own useExpandPill, and a flick-to-collapse
 * gesture wouldn't otherwise be observable up here). */
function ExpandedPanel({
  items,
  fgColor,
  mutedColor,
  close,
}: {
  items: DraftListRow[];
  fgColor: string;
  mutedColor: string;
  close: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text className="text-sm font-semibold" style={{ color: fgColor }}>
          In Progress
        </Text>
        <HapticPressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ padding: 4 }}
        >
          <IconSymbol name="xmark" size={16} color={mutedColor} />
        </HapticPressable>
      </View>
      <Grid<DraftListRow>
        data={items}
        columns={1}
        gap={GRID_GAP}
        keyExtractor={(row, i) =>
          row.kind === "header" ? `h-${row.label}-${i}` : row.entry.id
        }
        renderItem={({ item }) => (
          <DraftRow
            row={item}
            nowMs={nowMs}
            onResume={close}
            onDiscarded={() => {
              if (useDraftsStore.getState().totalCount === 0) close();
            }}
          />
        )}
      />
    </View>
  );
}

/**
 * The always-mounted, drafts-aware pill — see the Global Draft Inbox plan.
 * Slides fully offscreen (`translateY`) when no drafts exist and back into
 * view the moment one is saved, instead of being conditionally rendered,
 * so it can animate in/out rather than popping.
 */
export function DraftInboxPill() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { md } = useBreakpoint();
  const { isIOS, isWeb } = usePlatform();
  const sidebarPinned = useUIStore((s) => s.sidebarPinned);
  const totalCount = useDraftsStore((s) => s.totalCount);
  const modules = useDraftsStore((s) => s.modules);
  const mutedColor = useThemeColor("muted-foreground");
  const fgColor = useThemeColor("foreground");

  const hasDrafts = totalCount > 0;
  const InsetBottom = !isIOS ? insets.bottom + PILL_MARGIN : insets.bottom;

  const translateY = useSharedValue(hasDrafts ? 0 : HIDDEN_OFFSET);
  useEffect(() => {
    translateY.value = withSpring(
      hasDrafts ? 0 : HIDDEN_OFFSET,
      springs.snappy,
    );
  }, [hasDrafts, translateY]);
  const showStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const items = useMemo(() => flattenDrafts(modules), [modules]);
  const expandedMaxHeight = Math.min(
    MAX_EXPANDED_HEIGHT,
    HEADER_HEIGHT + expandedMenuHeight(items.length, 1),
  );
  const expandedWidth = Math.min(
    MAX_EXPANDED_WIDTH,
    screenWidth - 2 * (PILL_MARGIN + Math.max(insets.left, insets.right)),
  );

  const positionStyle = md
    ? {
        left:
          PILL_MARGIN +
          insets.left +
          (sidebarPinned ? SIDEBAR_EXPANDED_W : SEARCH_SIZE) +
          PILL_MARGIN,
        bottom: InsetBottom,
      }
    : {
        bottom: InsetBottom + MOBILE_PILL_H + PILL_MARGIN,
        left: PILL_MARGIN + insets.left,
        right: PILL_MARGIN + insets.right,
      };

  return (
    <Animated.View
      style={[
        styles.wrapper,
        positionStyle,
        showStyle,
        { paddingVertical: PILL_MARGIN / 1.5 },
      ]}
      pointerEvents={hasDrafts ? "box-none" : "none"}
      className="flex-col items-center justify-center"
    >
      <FloatingPill
        expandedMaxHeight={expandedMaxHeight}
        expandedWidth={expandedWidth}
        accessibilityLabel="In-progress drafts"
        renderCollapsed={({ toggle }) => (
          <HapticPressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={`${totalCount} in progress`}
            style={styles.collapsedRow}
          >
            <IconSymbol name="doc.text" size={14} color={fgColor} />
            <Text
              className={cn("text-xs font-medium", isWeb && "w-[80px]")}
              style={{ color: fgColor }}
              numberOfLines={1}
            >
              {totalCount} In Progress
            </Text>
          </HapticPressable>
        )}
        renderExpanded={({ close }) => (
          <ExpandedPanel
            items={items}
            fgColor={fgColor}
            mutedColor={mutedColor}
            close={close}
          />
        )}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // alignItems: "center" so a collapsed (content-hugging) pill sits
  // centered within the wrapper's full mobile span instead of stretching
  // — see FloatingPill's own onLayout-measured collapsed width.
  wrapper: { position: "absolute", alignItems: "center" },
  collapsedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    height: HEADER_HEIGHT,
  },
});
