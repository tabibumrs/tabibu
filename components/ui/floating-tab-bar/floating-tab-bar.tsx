import React, { useCallback, useMemo } from "react";
import { View, Pressable, StyleSheet } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { HapticPressable } from "../haptic-pressable";

// ── Tab configuration ────────────────────────────────────────────────────────

const MAIN_TABS = [
  { name: "index", label: "Dashboard", sfSymbol: "square.grid.2x2.fill" },
  { name: "patients", label: "Patients", sfSymbol: "person.2.fill" },
  { name: "triage", label: "Triage", sfSymbol: "waveform.path.ecg" },
  {
    name: "clinical-operations",
    label: "Clinical Operations",
    sfSymbol: "cross.case.fill",
  },
  { name: "pharmacy", label: "Pharmacy", sfSymbol: "pills.fill" },
  { name: "laboratory", label: "Laboratory", sfSymbol: "testtube.2" },
  { name: "reports", label: "Reports", sfSymbol: "chart.xyaxis.line" },
] as const;

const SETTINGS_TAB = {
  name: "settings",
  label: "Settings",
  sfSymbol: "gearshape.fill",
} as const;

// First 4 main tabs + settings = 5 tabs on mobile
const MOBILE_TABS = [...MAIN_TABS.slice(0, 4), SETTINGS_TAB] as const;

// ── Layout constants (exported so _layout.tsx can compute matching padding) ──

export const PILL_MARGIN = 12;
export const SIDEBAR_W = 60;
export const MOBILE_PILL_H = 60; // icon 24 + button padding 20 + row padding 16
export const SEARCH_SIZE = 56;
const SIDEBAR_RADIUS = 30;
const MOBILE_RADIUS = 24;
const ICON_SIZE = 24;

// ── TabButton ────────────────────────────────────────────────────────────────

type TabConfig = (typeof MAIN_TABS)[number] | typeof SETTINGS_TAB;

interface TabButtonProps {
  tab: TabConfig;
  active: boolean;
  onPress: () => void;
  dark: boolean;
  style?: object;
}

const TabButton = React.memo(function TabButton({
  tab,
  active,
  onPress,
  dark,
  style,
}: TabButtonProps) {
  const color = active
    ? dark
      ? "#ffffff"
      : "#111111"
    : dark
      ? "#6b7280"
      : "#9ca3af";

  return (
    <HapticPressable
      onPress={onPress}
      style={[s.tabButton, style]}
      accessibilityRole="button"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: active }}
    >
      <IconSymbol name={tab.sfSymbol as any} size={ICON_SIZE} color={color} />
    </HapticPressable>
  );
});

// ── FloatingTabBar ────────────────────────────────────────────────────────────

export interface FloatingTabBarProps {
  onSearchPress: () => void;
}

export function FloatingTabBar({ onSearchPress }: FloatingTabBarProps) {
  const { md } = useBreakpoint();
  const dark = useColorScheme() === "dark";
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const activeTab = useMemo(() => {
    if (pathname === "/" || pathname === "/index") return "index";
    // Handle nested routes: /patients/123 → "patients"
    return pathname.split("/")[1] ?? "index";
  }, [pathname]);

  const navigate = useCallback(
    (name: string) => {
      if (name === "index") {
        router.navigate("/");
      } else {
        router.navigate(`/${name}` as any);
      }
    },
    [router],
  );

  const searchColor = dark ? "#ffffff" : "#111111";

  // ── Sidebar (md+) ──────────────────────────────────────────────────────────
  if (md) {
    return (
      <View
        style={[s.mainContainer, StyleSheet.absoluteFillObject]}
        pointerEvents="box-none"
      >
        {/* Main sidebar pill: 7 tabs at top, settings at bottom */}
        <View
          pointerEvents="box-none"
          style={[
            s.sidebarPill,
            {
              left: PILL_MARGIN + insets.left,
              top: insets.top + PILL_MARGIN,
              // Leave room below for the search button
              bottom: insets.bottom + SEARCH_SIZE + PILL_MARGIN * 2,
              width: SIDEBAR_W,
            },
          ]}
          className="border border-border"
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            glassEffect="regular"
          />
          <View style={s.sidebarContent}>
            <View>
              {MAIN_TABS.map((tab) => (
                <TabButton
                  key={tab.name}
                  tab={tab}
                  active={activeTab === tab.name}
                  onPress={() => navigate(tab.name)}
                  dark={dark}
                />
              ))}
            </View>
            {/* Settings justified to the bottom */}
            <TabButton
              tab={SETTINGS_TAB}
              active={activeTab === "settings"}
              onPress={() => navigate("settings")}
              dark={dark}
            />
          </View>
        </View>

        {/* Search circle below sidebar */}
        <HapticPressable
          onPress={onSearchPress}
          style={[
            s.absoluteSearchButton,
            {
              left: PILL_MARGIN + insets.left,
              bottom: insets.bottom + PILL_MARGIN,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Search"
          className="border border-border"
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            glassEffect="regular"
          />
          <IconSymbol
            name="magnifyingglass"
            size={ICON_SIZE}
            color={searchColor}
          />
        </HapticPressable>
      </View>
    );
  }

  // ── Mobile bottom bar ──────────────────────────────────────────────────────
  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
      <View
        pointerEvents="box-none"
        style={[
          s.mobileRow,
          {
            bottom: insets.bottom + PILL_MARGIN,
            left: PILL_MARGIN + insets.left,
            right: PILL_MARGIN + insets.right,
          },
        ]}
      >
        {/* Main pill */}
        <View style={s.mobilePill}>
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
          />
          <View style={s.mobileTabRow}>
            {MOBILE_TABS.map((tab) => (
              <TabButton
                key={tab.name}
                tab={tab}
                active={activeTab === tab.name}
                onPress={() => navigate(tab.name)}
                dark={dark}
                style={s.mobileTabFlex}
              />
            ))}
          </View>
        </View>

        {/* Search circle */}
        <HapticPressable
          onPress={onSearchPress}
          style={s.searchButton}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
          />
          <IconSymbol
            name="magnifyingglass"
            size={ICON_SIZE}
            color={searchColor}
          />
        </HapticPressable>
      </View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  mainContainer: {
    flex: 1,
    position: "relative",
  },
  tabButton: {
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
  },
  sidebarPill: {
    position: "absolute",
    overflow: "hidden",
    borderRadius: SIDEBAR_RADIUS,
  },
  sidebarContent: {
    flex: 1,
    paddingVertical: 8,
    justifyContent: "space-between",
  },
  mobileRow: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mobilePill: {
    flex: 1,
    overflow: "hidden",
    borderRadius: MOBILE_RADIUS,
  },
  mobileTabRow: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  mobileTabFlex: {
    flex: 1,
  },
  searchButton: {
    position: "relative",
    width: SEARCH_SIZE,
    height: SEARCH_SIZE,
    borderRadius: SEARCH_SIZE / 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  absoluteSearchButton: {
    position: "absolute",
    width: SEARCH_SIZE,
    height: SEARCH_SIZE,
    borderRadius: SEARCH_SIZE / 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
