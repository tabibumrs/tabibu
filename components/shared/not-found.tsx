import { View, Text } from "react-native";
import { router } from "expo-router";
import { Button } from "@/components/ui/button";

/** Generic "record not found" state for any detail screen (e.g. a patient,
 * visit, or order id that doesn't resolve) — the entity-specific wording is
 * the caller's job via `title`. */
export function NotFound({ title }: { title: string }) {
  return (
    <View className="items-center gap-3 px-4 py-16">
      <Text className="text-sm text-muted-foreground">{title}</Text>
      <Button
        variant="outline"
        size="sm"
        className="rounded-full px-4"
        onPress={() => router.back()}
      >
        Go back
      </Button>
    </View>
  );
}
