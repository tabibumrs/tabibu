import { Stack } from "expo-router";

export default function VisitsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        fullScreenGestureEnabled: true,
        gestureDirection: "horizontal",
      }}
    />
  );
}
