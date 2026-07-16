import { Stack } from "expo-router";

export default function ExtensionsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        fullScreenGestureEnabled: true,
        gestureDirection: "horizontal",
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="[name]" options={{ presentation: "modal" }} />
    </Stack>
  );
}
