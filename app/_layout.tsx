import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TrueSheetProvider } from "@lodev09/react-native-true-sheet";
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
  OverlayHost,
  TopLayer,
} from "@/components/ui/portal";
import { Toaster } from "@/components/ui/toast";
import { AlertHost } from "@/components/ui/alert";
import { RefreshIndicatorHost } from "@/components/ui/morphing-activity-indicator";
import "@/lib/forms/index";
// Sheet pages register themselves (lib/sheets/registry.ts) on import.
import "@/components/sheets/pages";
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

  // "system" must reach Uniwind as "system", not as the scheme it currently
  // resolves to. On native, setTheme("light"/"dark") also calls
  // Appearance.setColorScheme() with that value, which pins the app's own
  // appearance — from then on useColorScheme() reports the pinned value
  // instead of the OS, so a later OS light/dark switch never arrives and
  // "system" silently freezes on whatever it last resolved to. "system"
  // resets Appearance to "unspecified" and makes Uniwind follow the OS.
  useEffect(() => {
    Uniwind.setTheme(prefScheme === "system" ? "system" : prefScheme);
  }, [prefScheme]);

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
      <TrueSheetProvider>
        <SafeAreaProvider>
          <PortalProvider>
            <ThemeProvider
              value={activeScheme === "dark" ? DarkTheme : DefaultTheme}
            >
              <Stack
                screenOptions={{
                  fullScreenGestureEnabled: true,
                  gestureDirection: "horizontal",
                  animation: "slide_from_right",
                  headerShown: false,
                }}
              >
                <Stack.Protected guard={isAuthenticated}>
                  <Stack.Screen
                    name="(tabs)"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="new-form"
                    options={{ presentation: "modal", headerShown: false }}
                  />
                  {/* Cross-module detail screens live on the root stack, so a
                      patient opened from Visits, Triage or a bill sheet is
                      pushed over wherever the user is — Back returns there.
                      Same URLs as before (/patients/[id] …). */}
                  <Stack.Screen name="patients/[id]" />
                  <Stack.Screen name="persons/[id]" />
                  <Stack.Screen name="billing/[id]" />
                  <Stack.Screen name="orders/[id]" />
                  <Stack.Screen name="inventory/[id]" />
                  <Stack.Screen name="admin/roles/[id]" />
                </Stack.Protected>

                <Stack.Protected guard={!isAuthenticated}>
                  <Stack.Screen name="auth" options={{ headerShown: false }} />
                </Stack.Protected>
              </Stack>
              <StatusBar style="auto" />
            </ThemeProvider>
            <PortalHost />

            {/* Draws portaled content above native sheets/modals — one
                variant per platform, see components/ui/portal/overlay-host. */}
            <OverlayHost>
              <PanelPortalHost />
            </OverlayHost>

            {/* Toasts, alerts and the refresh pill draw above every screen's
                global sheet (native sheets present above the React root). */}
            <TopLayer>
              <RefreshIndicatorHost />
              <Toaster />
              <AlertHost />
            </TopLayer>
          </PortalProvider>
        </SafeAreaProvider>
      </TrueSheetProvider>
    </GestureHandlerRootView>
  );
}
