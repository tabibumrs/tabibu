import { View, Text } from "react-native";

/** Generic "no real backend module yet for this tab" state — an honest
 * empty state, not fabricated data. Reusable across any detail screen with
 * tabs that don't have real data behind them yet. */
export function EmptyTab({ label }: { label: string }) {
  return (
    <View className="items-center rounded-2xl bg-card px-4 py-12">
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <Text className="mt-1 text-sm text-muted-foreground">
        No records yet.
      </Text>
    </View>
  );
}
