import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
} from "react-native";
import { usePathname, useRouter } from "expo-router";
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
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { HapticPressable } from "../haptic-pressable";
import {
  MODULE_REGISTRY,
  MODULE_IDS,
  type ScreenModule,
  type ModuleGroup,
} from "@/lib/modules";
import { MODULE_SUBJECT } from "@/lib/ability";
import { useAbilityStore } from "@/store/ability-store";
import { useUIStore } from "@/store/ui-store";
import { duration } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";

// ── Layout constants (exported so _layout.tsx can compute matching padding) ──
// SIDEBAR_W is the COLLAPSED width — content padding never shifts when the rail
// expands, because the rail floats above the content.
export const PILL_MARGIN = 12;
export const SIDEBAR_W = 60;
export const SIDEBAR_EXPANDED_W = 236;
export const MOBILE_PILL_H = 60;
export const SEARCH_SIZE = 56;
const SIDEBAR_RADIUS = 60;
const SIDEBAR_RADIUS_EXPANDED = 24;
const ICON_SIZE = 24;
const IsIOS = Platform.OS === "ios";
const IsAndroid = Platform.OS === "android";

const GROUP_ORDER: ModuleGroup[] = [
  "Clinical",
  "Diagnostics",
  "Finance",
  "Insights",
  "System",
];
const isWeb = Platform.OS === "web";

// ── Color helpers ────────────────────────────────────────────────────────────

function navColors(dark: boolean) {
  return {
    inactive: dark ? "#6b7280" : "#9ca3af",
    label: dark ? "#e5e7eb" : "#374151",
    labelMuted: dark ? "#9ca3af" : "#6b7280",
  };
}

// ── Rail row (expanded): icon + label + star toggle ──────────────────────────

interface RailRowProps {
  module: ScreenModule;
  active: boolean;
  expanded: boolean;
  starred: boolean;
  canStar: boolean;
  onPress: () => void;
  onToggleStar: () => void;
  dark: boolean;
}

const RailRow = React.memo(function RailRow({
  module,
  active,
  expanded,
  starred,
  canStar,
  onPress,
  onToggleStar,
  dark,
}: RailRowProps) {
  const c = navColors(dark);
  const entry = MODULE_REGISTRY[module];
  const primaryColor = useThemeColor("primary");

  return (
    <HapticPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={entry.label}
      accessibilityState={{ selected: active }}
      style={s.row}
      className={active ? "bg-accent" : ""}
    >
      <View style={s.iconSlot}>
        <IconSymbol
          name={entry.sfSymbol as any}
          size={ICON_SIZE}
          color={active ? primaryColor : c.inactive}
        />
      </View>
      {expanded && (
        <>
          <Text
            numberOfLines={1}
            style={[s.rowLabel, { color: active ? primaryColor : c.label }]}
          >
            {entry.label}
          </Text>
          {canStar && (
            <Pressable
              onPress={onToggleStar}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                starred ? `Unpin ${entry.label}` : `Pin ${entry.label}`
              }
              style={s.starBtn}
            >
              <IconSymbol
                name={starred ? "star.fill" : "star"}
                size={15}
                color={starred ? primaryColor : c.labelMuted}
              />
            </Pressable>
          )}
        </>
      )}
    </HapticPressable>
  );
});

// ── FloatingTabBar ────────────────────────────────────────────────────────────

export interface FloatingTabBarProps {}

export function FloatingTabBar({}: FloatingTabBarProps) {
  const { md } = useBreakpoint();
  const dark = useColorScheme() === "dark";
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const InsetBottom = !IsIOS ? insets.bottom + PILL_MARGIN : insets.bottom;
  const c = navColors(dark);
  const primaryColor = useThemeColor("primary");

  const ability = useAbilityStore((st) => st.ability);
  const starred = useUIStore((s) => s.starred);
  const toggleStar = useUIStore((s) => s.toggleStar);

  const [hovered, setHovered] = useState(false);
  const pinned = useUIStore((s) => s.sidebarPinned);
  const toggleSidebarPinned = useUIStore((s) => s.toggleSidebarPinned);
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);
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

  const activeTab = useMemo(() => {
    if (pathname === "/" || pathname === "/index") return "index";
    return pathname.split("/")[1] ?? "index";
  }, [pathname]);

  // Modules this user is allowed to view (CASL), in registry order.
  const accessible = useMemo(
    () => MODULE_IDS.filter((id) => ability.can("view", MODULE_SUBJECT[id])),
    [ability],
  );

  // Collapsed rail = dashboard + the user's starred modules (settings is pinned
  // separately at the bottom). Expanded rail = the full accessible catalog so
  // the user can manage stars in place.
  const pinnedModules = useMemo(
    () =>
      accessible.filter(
        (id) =>
          id !== "settings" && (id === "dashboard" || starred.includes(id)),
      ),
    [accessible, starred],
  );

  const grouped = useMemo(() => {
    // dashboard is pinned above all groups; settings is pinned below
    const main = accessible.filter(
      (id) => id !== "settings" && id !== "dashboard",
    );
    return GROUP_ORDER.map((group) => ({
      group,
      modules: main.filter((id) => MODULE_REGISTRY[id].group === group),
    })).filter((g) => g.modules.length > 0);
  }, [accessible]);

  const navigate = useCallback(
    (id: ScreenModule) => {
      router.navigate((id === "dashboard" ? "/" : `/${id}`) as any);
    },
    [router],
  );

  const isActive = useCallback(
    (id: ScreenModule) =>
      id === "dashboard" ? activeTab === "index" : activeTab === id,
    [activeTab],
  );

  // ── Sidebar (md+) ──────────────────────────────────────────────────────────
  if (md) {
    return (
      <View
        style={[s.mainContainer, StyleSheet.absoluteFillObject]}
        pointerEvents="box-none"
      >
        <Animated.View
          {...hoverProps}
          // Web pointer events drive hover-to-expand; native uses the pin toggle.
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
          className="border border-border"
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            activate={!IsAndroid}
            className="bg-card"
            glassEffect="regular"
            opacity={1}
          />

          <View style={s.sidebarContent}>
            {/* Pin toggle — keeps the rail expanded on touch / by preference */}
            <Pressable
              onPress={toggleSidebarPinned}
              accessibilityRole="button"
              accessibilityLabel={pinned ? "Collapse menu" : "Expand menu"}
              style={[s.row, s.pinRow]}
            >
              <View style={s.iconSlot}>
                <IconSymbol
                  name={pinned ? "chevron.left" : "line.3.horizontal"}
                  size={20}
                  color={c.labelMuted}
                />
              </View>
              {expanded && (
                <Text style={[s.rowLabel, { color: c.labelMuted }]}>
                  Tabibu
                </Text>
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
        </Animated.View>

        {/* Search button — sits below the sidebar pill */}
        <Animated.View
          {...hoverProps}
          style={[
            s.absoluteSearchButton,
            searchAnimStyle,
            {
              left: PILL_MARGIN + insets.left,
              bottom: InsetBottom,
            },
          ]}
          className="border border-border"
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            activate={!IsAndroid}
            className="bg-card"
            glassEffect="regular"
            opacity={1}
          />
          <HapticPressable
            onPress={() => setSearchOpen(true)}
            style={[
              StyleSheet.absoluteFillObject,
              {
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Search"
          >
            <View style={s.iconSlot}>
              <IconSymbol
                name="magnifyingglass"
                size={20}
                color={c.labelMuted}
              />
            </View>
            {expanded && (
              <Text style={[s.rowLabel, { color: c.labelMuted }]}>Search</Text>
            )}
          </HapticPressable>
        </Animated.View>
      </View>
    );
  }

  // ── Mobile bottom bar ──────────────────────────────────────────────────────
  const mobileModules = pinnedModules.slice(0, 4);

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
        <View style={s.mobilePill} className="border border-border">
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            activate={!IsAndroid}
            className="bg-card"
            glassEffect="regular"
            opacity={1}
          />
          <View style={s.mobileTabRow}>
            {mobileModules.map((id) => (
              <HapticPressable
                key={id}
                onPress={() => navigate(id)}
                style={[s.tabButton, s.mobileTabFlex]}
                accessibilityRole="button"
                accessibilityLabel={MODULE_REGISTRY[id].label}
                accessibilityState={{ selected: isActive(id) }}
              >
                <IconSymbol
                  name={MODULE_REGISTRY[id].sfSymbol as any}
                  size={ICON_SIZE}
                  color={isActive(id) ? primaryColor : c.inactive}
                />
              </HapticPressable>
            ))}
            {accessible.includes("settings") && (
              <HapticPressable
                onPress={() => navigate("settings")}
                style={[s.tabButton, s.mobileTabFlex]}
                accessibilityRole="button"
                accessibilityLabel="Settings"
                accessibilityState={{ selected: isActive("settings") }}
              >
                <IconSymbol
                  name={MODULE_REGISTRY.settings.sfSymbol as any}
                  size={ICON_SIZE}
                  color={isActive("settings") ? primaryColor : c.inactive}
                />
              </HapticPressable>
            )}
          </View>
        </View>

        {/* Search button — sits to the right of the tab pill */}
        <View style={s.searchButton} className="border border-border">
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            activate={!IsAndroid}
            className="bg-card"
            glassEffect="regular"
            opacity={1}
          />
          <HapticPressable
            onPress={() => setSearchOpen(true)}
            style={StyleSheet.absoluteFillObject}
            accessibilityRole="button"
            accessibilityLabel="Search"
            className="items-center justify-center"
          >
            <IconSymbol name="magnifyingglass" size={22} color={c.labelMuted} />
          </HapticPressable>
        </View>
      </View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  mainContainer: { flex: 1, position: "relative" },
  sidebarPill: { position: "absolute", overflow: "hidden" },
  sidebarContent: {
    flex: 1,
    paddingVertical: 8,
    justifyContent: "space-between",
  },
  scrollArea: { flex: 1 },
  group: { marginBottom: 6 },
  groupLabel: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 6,
    borderRadius: SIDEBAR_RADIUS,
    minHeight: 44,
  },
  pinRow: { marginBottom: 4 },
  iconSlot: {
    width: SIDEBAR_W - 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { flex: 1, fontSize: 14, fontWeight: "600" },
  starBtn: {
    paddingHorizontal: 10,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  tabButton: { alignItems: "center", justifyContent: "center", padding: 10 },
  mobileRow: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mobilePill: { flex: 1, overflow: "hidden", borderRadius: SIDEBAR_RADIUS },
  mobileTabRow: {
    flexDirection: "row",
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  mobileTabFlex: { flex: 1 },
  searchButton: {
    position: "relative",
    width: SEARCH_SIZE,
    height: SEARCH_SIZE,
    borderRadius: SIDEBAR_RADIUS,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  absoluteSearchButton: {
    position: "absolute",
    height: SEARCH_SIZE,
    borderRadius: SIDEBAR_RADIUS,
    overflow: "hidden",
  },
});
