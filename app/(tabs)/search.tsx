import { View } from "react-native";

// Placeholder route required by Expo Router for the search Tabs.Screen.
// The tab button is intercepted in _layout.tsx to open SearchModal instead
// of navigating here, so this screen is never actually rendered.
export default function SearchScreen() {
  return <View />;
}
