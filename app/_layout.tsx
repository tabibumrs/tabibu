import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useSyncActiveModule } from "@/hooks/use-sync-active-module";
import { useAppActive } from "@/hooks/use-app-active";
import { useSessionStore } from "@/store/session-store";
import { useUIStore } from "@/store/ui-store";
import { useReferenceStore } from "@/store/reference-store";
import { useNotificationsStore } from "@/store/notifications-store";
import { ACCENT_VARS } from "@/lib/theme";
import { PortalHost } from "@rn-primitives/portal";
import { Toaster } from "@/components/ui/toast";
import { AlertHost } from "@/components/ui/alert";
import { GlobalFormSheetHost } from "@/components/forms/global-form-sheet-host";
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

  // Preloads the enum catalog + visit types once a profile is actually
  // signed in. Gated on hasHydrated, not just isAuthenticated: isAuthenticated
  // is part of the persisted session state and comes back true synchronously
  // on rehydration, before activeToken is actually restored (that happens
  // asynchronously in session-store's onRehydrateStorage, after a
  // secureStore read + a getAccount network round-trip) — firing on
  // isAuthenticated alone races that and can send these requests with no
  // token yet (401s on a slow cold boot). hasHydrated only flips true in
  // that same onRehydrateStorage's `finally`, once activeToken is guaranteed
  // set, so it's the correct signal, not a fixed-delay guess. Re-fires on
  // every profile switch, not just once ever: different profiles can be on
  // different backend URLs with different privilege sets.
  useEffect(() => {
    if (hasHydrated && isAuthenticated && activeProfileId) {
      void useReferenceStore.getState().fetchAll();
    }
  }, [hasHydrated, isAuthenticated, activeProfileId]);

  // Opens the realtime WebSocket connection once a profile is actually
  // signed in — same hasHydrated/isAuthenticated/activeProfileId gating as
  // the reference-store preload above, for the same reason (activeToken
  // must be guaranteed restored before buildRealtimeUrl() reads it).
  // Disconnects on sign-out/profile-switch so a stale profile's socket
  // doesn't linger; connect() is itself a no-op if already connected.
  useEffect(() => {
    if (hasHydrated && isAuthenticated && activeProfileId) {
      useNotificationsStore.getState().connect();
      return () => useNotificationsStore.getState().disconnect();
    }
  }, [hasHydrated, isAuthenticated, activeProfileId]);

  // Re-checks the connection whenever the app returns to the foreground —
  // see useAppActive's own doc comment (a backgrounded app's socket is
  // often silently dropped with no close event ever firing). Guarded on
  // isAuthenticated/activeProfileId here too: checkConnection() ultimately
  // calls buildRealtimeUrl(), which throws if there's no active profile.
  // Deps declare what this callback actually reads, matching useEffect's
  // own convention (useAppActive always calls the latest closure via a ref
  // regardless, but this keeps the dependency explicit rather than implicit).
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
        <BottomSheetModalProvider>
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
            <Toaster />
            <GlobalFormSheetHost />
            <AlertHost />
          </ThemeProvider>
          <PortalHost />
        </BottomSheetModalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
