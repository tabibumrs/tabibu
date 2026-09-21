import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useSyncActiveModule } from "@/hooks/use-sync-active-module";
import { useAppActive } from "@/hooks/use-app-active";
import { useSessionStore } from "@/store/session-store";
import { useUIStore } from "@/store/ui-store";
import { useReferenceStore } from "@/store/reference-store";
import { useNotificationsStore } from "@/store/notifications-store";
import { ACCENT_VARS } from "@/lib/theme";
import { PortalHost } from "@rn-primitives/portal";
import {
  PortalProvider,
  PortalHost as PanelPortalHost,
} from "@/components/ui/portal";
import { Toaster } from "@/components/ui/toast";
import { AlertHost } from "@/components/ui/alert";
import { GlobalFormSheetHost } from "@/components/forms/global-form-sheet-host";
import { RefreshIndicatorHost } from "@/components/ui/morphing-activity-indicator";
import "@/lib/forms/index";
import { Uniwind } from "uniwind";
import {
  configureReanimatedLogger,
  ReanimatedLogLevel,
} from "react-native-reanimated";
import "../global.css";

// react-native-collapsible-tab-view reads `index.value` during render to seed
// `indexDecimal` — it's a known pattern in that library, not a bug in our code.
// Suppress the strict-mode warning so it doesn't pollute the dev console.
configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false,
});

// Expo Go doesn't register a native splash controller per view, so these
// calls throw there — swallow silently; standalone builds work as expected.
try {
  SplashScreen.preventAutoHideAsync();
} catch {}

export default function RootLayout() {
  useSyncActiveModule();
  const deviceScheme = useColorScheme();
  const prefScheme = useUIStore((s) => s.colorSchemePreference);
  const accentTheme = useUIStore((s) => s.accentTheme);
  const activeScheme =
    prefScheme === "system" ? (deviceScheme ?? "light") : prefScheme;

  useEffect(() => {
    Uniwind.setTheme(activeScheme);
  }, [activeScheme]);

  useEffect(() => {
    const vars = ACCENT_VARS[accentTheme];
    Uniwind.updateCSSVariables("light", vars.light);
    Uniwind.updateCSSVariables("dark", vars.dark);
  }, [accentTheme]);

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const hasHydrated = useSessionStore((s) => s.hasHydrated);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);

  useEffect(() => {
    if (hasHydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [hasHydrated]);

  // Gated on hasHydrated, not just isAuthenticated: isAuthenticated comes
  // back true synchronously on rehydration, before activeToken is actually
  // restored — firing on it alone races that and can 401 on a slow cold
  // boot. Re-fires per profile switch since profiles can have different
  // backend URLs/privileges.
  useEffect(() => {
    if (hasHydrated && isAuthenticated && activeProfileId) {
      void useReferenceStore.getState().fetchAll();
    }
  }, [hasHydrated, isAuthenticated, activeProfileId]);

  // Same hasHydrated gating as above (buildRealtimeUrl() needs activeToken
  // restored). Disconnects on sign-out/profile-switch so a stale profile's
  // socket doesn't linger.
  useEffect(() => {
    if (hasHydrated && isAuthenticated && activeProfileId) {
      useNotificationsStore.getState().connect();
      return () => useNotificationsStore.getState().disconnect();
    }
  }, [hasHydrated, isAuthenticated, activeProfileId]);

  // Re-checks the connection on foreground return (see useAppActive's doc
  // comment — a backgrounded socket often drops silently). Guarded here too
  // since checkConnection() -> buildRealtimeUrl() throws with no active profile.
  useAppActive(() => {
    if (isAuthenticated && activeProfileId) {
      useNotificationsStore.getState().checkConnection();
    }
  }, [isAuthenticated, activeProfileId]);

  if (!hasHydrated) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PortalProvider>
          <ThemeProvider
            value={activeScheme === "dark" ? DarkTheme : DefaultTheme}
          >
            <Stack
              screenOptions={{
                fullScreenGestureEnabled: true,
                gestureDirection: "horizontal",
                headerShown: false,
              }}
            >
              <Stack.Protected guard={isAuthenticated}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="new-form"
                  options={{ presentation: "modal", headerShown: false }}
                />
              </Stack.Protected>

              <Stack.Protected guard={!isAuthenticated}>
                <Stack.Screen name="auth" options={{ headerShown: false }} />
              </Stack.Protected>

              <Stack.Screen
                name="add-profile"
                options={{ presentation: "modal", headerShown: false }}
              />
              <Stack.Screen
                name="change-url"
                options={{ presentation: "modal", headerShown: false }}
              />
            </Stack>
            <StatusBar style="auto" />
            <RefreshIndicatorHost />
            <Toaster />
            <GlobalFormSheetHost />
            <AlertHost />
          </ThemeProvider>
          <PortalHost />
          {/*
              iOS modals present in a separate native UIViewController layer,
              above React's own z-order — so PanelPortalHost (Popover/Menu/
              Select content) needs FullWindowOverlay to render above them,
              same as @gorhom/bottom-sheet. Android has no such layer.
            */}
          {Platform.OS === "ios" ? (
            <FullWindowOverlay>
              <PanelPortalHost />
            </FullWindowOverlay>
          ) : (
            <PanelPortalHost />
          )}
        </PortalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
