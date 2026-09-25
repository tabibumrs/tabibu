import { useEffect, useMemo } from "react";
import { View, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Glass, GlassContainer } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { Grid } from "@/components/ui/grid";
import { SegmentControl } from "@/components/ui/segment-control";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useUIStore } from "@/store/ui-store";
import { MODULE_REGISTRY, type ScreenModule } from "@/lib/modules";
import {
  useExpandPill,
  ExpandedMenuItems,
  linearTabStyles,
  expandedMenuHeight,
  GRID_COLUMNS,
  GRID_GAP,
} from "@/components/ui/linear-tab";
import {
  ICON_SIZE,
  IsIOS,
  MOBILE_PILL_H,
  PILL_MARGIN,
  SIDEBAR_RADIUS,
  SIDEBAR_RADIUS_EXPANDED,
  navColors,
} from "./constants";
import { s } from "./styles";
import { useModuleNav } from "./use-module-nav";

/** Pill slots. 4 modules + one trailing slot (Settings, or the overflow
 * trigger once there are more starred modules than fit). */
const VISIBLE_SLOTS = 4;

/**
 * !md layout (narrow — native and narrow web) — a bottom pill of module icons
 * beside a search button.
 *
 * Starred modules are unbounded but the pill only fits a few, so anything past
 * `VISIBLE_SLOTS` moves into a menu the pill expands upward to reveal. Settings
 * yields its pinned slot to the trigger in that case and joins the menu, which
 * keeps the slot count — and so the pill's layout — identical either way.
 */
export function MobileBar() {
  const dark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const InsetBottom = !IsIOS ? insets.bottom + PILL_MARGIN : insets.bottom;
  const c = navColors(dark);
  const primaryColor = useThemeColor("primary");

  const { accessible, pinnedModules, navigate, isActive } = useModuleNav();
  const setSearchOpen = useUIStore((st) => st.setSearchOpen);
  const searchOpen = useUIStore((st) => st.searchOpen);

  const hasOverflow = pinnedModules.length > VISIBLE_SLOTS;
  const visibleModules = useMemo(
    () => pinnedModules.slice(0, VISIBLE_SLOTS),
    [pinnedModules],
  );
  const overflowItems = useMemo(() => {
    if (!hasOverflow) return [];
    const ids = [
      ...pinnedModules.slice(VISIBLE_SLOTS),
      ...(accessible.includes("settings")
        ? (["settings"] as ScreenModule[])
        : []),
    ];
    return ids.map((id) => ({
      id,
      icon: MODULE_REGISTRY[id].sfSymbol,
      label: MODULE_REGISTRY[id].label,
    }));
  }, [hasOverflow, pinnedModules, accessible]);

  const {
    progress,
    expanded,
    setExpanded,
    toggle: toggleOverflow,
    panGesture,
  } = useExpandPill();

  // One SegmentControl spans the whole collapsed row — the trailing slot
  // (overflow toggle, or Settings once there's no overflow) is just another
  // segment with its own onSelect, so drag-to-select reaches it too instead
  // of stopping at the module icons.
  const trailingSegment = hasOverflow
    ? {
        id: "__overflow__",
        icon: expanded ? "xmark" : "circle.grid.3x3.fill",
        label: expanded ? "Hide more modules" : "Show more modules",
        onSelect: toggleOverflow,
      }
    : accessible.includes("settings")
      ? {
          id: "settings",
          icon: MODULE_REGISTRY.settings.sfSymbol,
          label: MODULE_REGISTRY.settings.label,
          onSelect: () => navigate("settings"),
        }
      : null;

  const segmentItems = [
    ...visibleModules.map((id) => ({
      id,
      icon: MODULE_REGISTRY[id].sfSymbol,
      label: MODULE_REGISTRY[id].label,
      onSelect: () => {
        navigate(id);
        setExpanded(false);
      },
    })),
    ...(trailingSegment ? [trailingSegment] : []),
  ];

  const selectedSegmentId = expanded
    ? "__overflow__"
    : (visibleModules.find((id) => isActive(id)) ??
      (accessible.includes("settings") && isActive("settings")
        ? "settings"
        : ""));

  const expandedPillHeight =
    MOBILE_PILL_H + expandedMenuHeight(overflowItems.length);
  const pillAnimStyle = useAnimatedStyle(() => ({
    height: interpolate(
      progress.value,
      [0, 1],
      [MOBILE_PILL_H, expandedPillHeight],
    ),
    borderRadius: interpolate(
      progress.value,
      [0, 1],
      [SIDEBAR_RADIUS, SIDEBAR_RADIUS_EXPANDED],
    ),
  }));
  // Search stays reachable while the menu is open — opening it just collapses
  // the menu, so the two never compete for the same screen space.
  useEffect(() => {
    if (searchOpen && expanded) setExpanded(false);
  }, [searchOpen, expanded, setExpanded]);

  return (
    <View style={{ pointerEvents: "box-none" }}>
      <View
        style={[
          s.mobileRow,
          { pointerEvents: "box-none" },
          {
            bottom: InsetBottom,
            left: PILL_MARGIN + insets.left,
            right: PILL_MARGIN + insets.right,
          },
        ]}
      >
        {/* Shares one Liquid Glass surface between the pill and the search
            button so they blend as one floating group instead of each
            sampling the background independently. */}
        <GlassContainer
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 8,
          }}
        >
          <GestureDetector gesture={panGesture}>
            <Animated.View style={[s.mobilePill, pillAnimStyle]}>
              <Glass
                interactive
                radius={expanded ? SIDEBAR_RADIUS_EXPANDED : SIDEBAR_RADIUS}
                fallbackClassName="bg-card border border-border"
                className="flex-1"
                style={StyleSheet.absoluteFill}
              >
                {/* Overflow menu — fills the space the pill grows into, above
                    the collapsed row which stays pinned to the bottom. */}
                {hasOverflow && (
                  <View
                    style={[StyleSheet.absoluteFill, { bottom: MOBILE_PILL_H }]}
                  >
                    <Grid
                      data={overflowItems}
                      columns={GRID_COLUMNS}
                      gap={GRID_GAP}
                      keyExtractor={(item) => item.id}
                      scrollEnabled={false}
                      style={linearTabStyles.expandedMenu}
                      renderItem={({ item, index }) => (
                        <ExpandedMenuItems
                          item={item}
                          index={index}
                          totalItems={overflowItems.length}
                          animationProgress={progress}
                          isSelected={isActive(item.id as ScreenModule)}
                          onPress={() => {
                            navigate(item.id as ScreenModule);
                            setExpanded(false);
                          }}
                          activeColor={primaryColor}
                          inactiveColor={c.inactive}
                        />
                      )}
                    />
                  </View>
                )}
                <View style={[s.mobileTabRow, s.mobileTabRowBottom]}>
                  <SegmentControl
                    items={segmentItems}
                    selectedId={selectedSegmentId}
                    activeColor={primaryColor}
                    inactiveColor={c.inactive}
                    iconSize={ICON_SIZE}
                  />
                </View>
              </Glass>
            </Animated.View>
          </GestureDetector>

          <Glass
            interactive
            radius={SIDEBAR_RADIUS}
            fallbackClassName="bg-card border border-border"
            style={s.searchButton}
          >
            <HapticPressable
              onPress={() => setSearchOpen(true)}
              style={{ flex: 1 }}
              accessibilityRole="button"
              accessibilityLabel="Search"
              className="items-center justify-center"
            >
              <IconSymbol
                name="magnifyingglass"
                size={22}
                color={c.labelMuted}
              />
            </HapticPressable>
          </Glass>
        </GlassContainer>
      </View>
    </View>
  );
}
