import { Stack } from "expo-router";
import { SheetHost } from "@/components/sheets/sheet-host";

export default function AuthLayout() {
  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          fullScreenGestureEnabled: true,
          gestureDirection: "horizontal",
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack>
      {/* Profiles / server sheet over the login screen. */}
      <SheetHost />
    </>
  );
}
