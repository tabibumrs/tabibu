import { useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Glass } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import {
  IsIOS,
  PILL_MARGIN,
  SEARCH_SIZE,
  SIDEBAR_EXPANDED_W,
  SIDEBAR_RADIUS,
  SIDEBAR_RADIUS_EXPANDED,
  SIDEBAR_W,
  isWeb,
  navColors,
} from "./constants";
import { s } from "./styles";
import { RailRow } from "./rail-row";
import { useModuleNav } from "./use-module-nav";

/**
 * md+ layout — a floating left rail that expands on hover (web) or via the pin
 * toggle (touch). Collapsed it shows dashboard + starred modules; expanded it
 * shows the full accessible catalog grouped by module group, so stars can be
 * managed in place.
 */
export function Sidebar() {
  const dark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const InsetBottom = !IsIOS ? insets.bottom + PILL_MARGIN : insets.bottom;
  const c = navColors(dark);
  const { md } = useBreakpoint();

  const {
    accessible,
    pinnedModules,
    grouped,
    starred,
    toggleStar,
    navigate,
    isActive,
  } = useModuleNav();

  const [hovered, setHovered] = useState(false);
  const pinned = useUIStore((st) => st.sidebarPinned);
  const toggleSidebarPinned = useUIStore((st) => st.toggleSidebarPinned);
  const setSearchOpen = useUIStore((st) => st.setSearchOpen);
  const expanded = md && (hovered || pinned);

  const widthSV = useSharedValue(SIDEBAR_W);
  const searchWidthSV = useSharedValue(SEARCH_SIZE);
  useEffect(() => {
    widthSV.value = withTiming(expanded ? SIDEBAR_EXPANDED_W : SIDEBAR_W, {
      duration: duration.ui,
    });
    searchWidthSV.value = withTiming(
      expanded ? SIDEBAR_EXPANDED_W : SEARCH_SIZE,
      { duration: duration.ui },
    );
  }, [expanded, widthSV, searchWidthSV]);
  const railAnimStyle = useAnimatedStyle(() => ({ width: widthSV.value }));
  const searchAnimStyle = useAnimatedStyle(() => ({
    width: searchWidthSV.value,
    borderRadius: interpolate(
      searchWidthSV.value,
      [SEARCH_SIZE, SIDEBAR_EXPANDED_W],
      [SEARCH_SIZE / 2, SIDEBAR_RADIUS_EXPANDED],
    ),
  }));
  // Web hover drives expansion. Pointer props aren't in the RN View types, so
  // pass them through an any-typed object. Native ignores these (uses the pin).
  const hoverProps: any = isWeb
    ? {
        onPointerEnter: () => setHovered(true),
        onPointerLeave: () => setHovered(false),
      }
    : {};

  return (
    <View
      style={[s.mainContainer, StyleSheet.absoluteFill]}
      pointerEvents="box-none"
    >
      <Animated.View
        {...hoverProps}
        style={[
          s.sidebarPill,
          railAnimStyle,
          {
            left: PILL_MARGIN + insets.left,
            top: insets.top + PILL_MARGIN,
            bottom: insets.bottom + SEARCH_SIZE + PILL_MARGIN * 2,
            borderRadius: expanded ? SIDEBAR_RADIUS_EXPANDED : SIDEBAR_RADIUS,
          },
        ]}
      >
        {/* Glass is the wrapper, not a backdrop fill — content sits inside
            its native GlassView so the platform tracks taps landing on it
            and reacts with its own material response, matching
            components/ui/fab/fab.tsx's pattern (and mobile-bar.tsx's pill,
            which nests its own Grid of buttons inside Glass the same way). */}
        <Glass
          interactive
          radius={expanded ? SIDEBAR_RADIUS_EXPANDED : SIDEBAR_RADIUS}
          fallbackClassName="bg-card border border-border"
          className="flex-1"
          style={StyleSheet.absoluteFill}
        >
          <View style={s.sidebarContent}>
            {/* Pin toggle — keeps the rail expanded on touch / by preference */}
            <Pressable
              onPress={toggleSidebarPinned}
              accessibilityRole="button"
              accessibilityLabel={pinned ? "Collapse menu" : "Expand menu"}
              style={[s.row, s.pinRow]}
            >
              <View style={s.iconSlot}>
                <IconSymbol name="sidebar.left" size={20} color={c.label} />
              </View>
              {expanded && (
                <Text style={[s.rowLabel, { color: c.label }]}>Tabibu</Text>
              )}
            </Pressable>

            <View style={s.scrollArea}>
              {expanded ? (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={{ flex: 1 }}
                >
                  {/* Dashboard always at top — mirroring Settings pinned at bottom */}
                  {accessible.includes("dashboard") && (
                    <RailRow
                      module="dashboard"
                      active={isActive("dashboard")}
                      expanded
                      starred={false}
                      canStar={false}
                      onPress={() => navigate("dashboard")}
                      onToggleStar={() => {}}
                      dark={dark}
                    />
                  )}
                  {grouped.map(({ group, modules }) => (
                    <View key={group} style={s.group}>
                      <Text style={[s.groupLabel, { color: c.labelMuted }]}>
                        {group}
                      </Text>
                      {modules.map((id) => (
                        <RailRow
                          key={id}
                          module={id}
                          active={isActive(id)}
                          expanded
                          starred={starred.includes(id)}
                          canStar
                          onPress={() => navigate(id)}
                          onToggleStar={() => toggleStar(id)}
                          dark={dark}
                        />
                      ))}
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ gap: 2 }}
                >
                  {pinnedModules.map((id) => (
                    <RailRow
                      key={id}
                      module={id}
                      active={isActive(id)}
                      expanded={false}
                      starred
                      canStar={false}
                      onPress={() => navigate(id)}
                      onToggleStar={() => toggleStar(id)}
                      dark={dark}
                    />
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Settings pinned to the bottom */}
            {accessible.includes("settings") && (
              <RailRow
                module="settings"
                active={isActive("settings")}
                expanded={expanded}
                starred={false}
                canStar={false}
                onPress={() => navigate("settings")}
                onToggleStar={() => {}}
                dark={dark}
              />
            )}
          </View>
        </Glass>
      </Animated.View>

      {/* Search button — sits below the sidebar pill */}
      <Animated.View
        {...hoverProps}
        style={[
          s.absoluteSearchButton,
          searchAnimStyle,
          { left: PILL_MARGIN + insets.left, bottom: InsetBottom },
        ]}
      >
        <Glass
          interactive
          radius={expanded ? SIDEBAR_RADIUS_EXPANDED : SEARCH_SIZE / 2}
          fallbackClassName="bg-card border border-border"
          className="flex-1"
          style={StyleSheet.absoluteFill}
        >
          <HapticPressable
            onPress={() => setSearchOpen(true)}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              marginHorizontal: 6,
            }}
            accessibilityRole="button"
            accessibilityLabel="Search"
          >
            <View style={s.iconSlot}>
              <IconSymbol name="magnifyingglass" size={20} color={c.label} />
            </View>
            {expanded && (
              <Text style={[s.rowLabel, { color: c.label }]}>Search</Text>
            )}
          </HapticPressable>
        </Glass>
      </Animated.View>
    </View>
  );
}
