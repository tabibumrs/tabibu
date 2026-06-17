import { View, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface PlaceholderScreenProps {
  name: string;
}

export function PlaceholderScreen({ name }: PlaceholderScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 items-center justify-center bg-background"
      style={{ paddingTop: insets.top }}
    >
      <Text className="text-2xl font-bold text-foreground">{name}</Text>
      <Text className="text-sm text-muted-foreground mt-2">Coming soon</Text>
    </View>
  );
}
