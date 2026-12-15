import { Platform } from "react-native";
import { Stack } from "expo-router";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import type { ScreenNativeChromeProps } from "./native-chrome";

export type { ScreenNativeChromeProps } from "./native-chrome";

/** Toolbar buttons shown before the rest collapse into a ⋯ menu. */
const MAX_BUTTONS = 2;

const IOS_MAJOR = parseInt(String(Platform.Version), 10);

/** True when this screen opts in (`config.nativeChrome`) and the OS has
 * Liquid Glass bars (iOS 26+). */
export function useNativeChrome(config: ScreenLayoutConfig): boolean {
  return !!config.nativeChrome && IOS_MAJOR >= 26;
}

/**
 * The screen's title, back button and actions as the native navigation bar
 * — so iOS 26's Liquid Glass morphs them into the next screen's bar on a
 * push within the same native stack (the Revolut/Settings transition),
 * which our own drawn chrome can't do. Transparent, so the hero and its
 * blur still show beneath it. Overflow actions go behind a native ⋯ menu.
 */
export function ScreenNativeChrome({
  config,
  actions,
  activeTab,
}: ScreenNativeChromeProps) {
  const visible = actions
    .filter((a) => !a.hidden)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const buttons = visible.slice(
    0,
    visible.length > MAX_BUTTONS ? MAX_BUTTONS - 1 : MAX_BUTTONS,
  );
  const overflow = visible.slice(buttons.length);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          headerTransparent: true,
          headerShadowVisible: false,
          headerLargeTitle: false,
          headerBackButtonDisplayMode: "minimal",
          title: config.title,
        }}
      />
      {visible.length > 0 ? (
        <Stack.Toolbar placement="right">
          {buttons.map((a) => (
            <Stack.Toolbar.Button
              key={a.label}
              icon={(a.icon ?? "circle") as never}
              accessibilityLabel={a.label}
              disabled={a.disabled}
              onPress={() => a.onPress(activeTab)}
            />
          ))}
          {overflow.length > 0 ? (
            <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
              {overflow.map((a) => (
                <Stack.Toolbar.MenuAction
                  key={a.label}
                  icon={(a.icon ?? "circle") as never}
                  destructive={a.variant === "destructive"}
                  disabled={a.disabled}
                  onPress={() => a.onPress(activeTab)}
                >
                  {a.label}
                </Stack.Toolbar.MenuAction>
              ))}
            </Stack.Toolbar.Menu>
          ) : null}
        </Stack.Toolbar>
      ) : null}
    </>
  );
}
