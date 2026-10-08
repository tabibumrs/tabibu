import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Avatar } from "@/components/ui/avatar";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Text } from "@/components/ui/text";
import { useThemeColor } from "@/hooks/use-theme-color";
import { listName } from "@/lib/format";
import type { RelationshipWithPerson } from "@/types/persons";

interface RelationshipChipRowProps {
  relationships: RelationshipWithPerson[];
  /** Renders a trailing "+" chip that calls this when pressed — omit for a
   * read-only row (e.g. "next of kin to", where adding doesn't make sense
   * from the other person's own screen). */
  onAdd?: () => void;
}

/** Horizontal scroll of avatar+name chips — no existing primitive fit this
 * shape (`Avatar.Group` is an overlapping stack, not individually-tappable
 * chips with an add button, and is unused elsewhere in the app). Each chip
 * navigates to that person's own detail screen. */
export function RelationshipChipRow({
  relationships,
  onAdd,
}: RelationshipChipRowProps) {
  const mutedForeground = useThemeColor("muted-foreground");

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="-mx-1"
    >
      <View className="flex-row gap-4 px-1">
        {relationships.map((rel) => (
          <HapticPressable
            key={rel.id}
            onPress={() =>
              router.push({
                pathname: "/persons/[id]",
                params: { id: rel.other_person_id },
              })
            }
            className="items-center gap-1.5"
            style={{ width: 64 }}
          >
            <Avatar
              given={rel.other_given_name}
              family={rel.other_family_name}
              photoUrl={rel.other_photo_url}
              size={48}
              variant="people"
            />
            <Text size="xs" muted numberOfLines={1} className="text-center">
              {listName(rel.other_given_name, rel.other_family_name)}
            </Text>
          </HapticPressable>
        ))}
        {onAdd ? (
          <HapticPressable
            onPress={onAdd}
            radius={999}
            className="items-center gap-1.5"
            style={{ width: 64 }}
          >
            <View
              className="items-center justify-center rounded-full border border-dashed border-border"
              style={{ width: 48, height: 48 }}
            >
              <IconSymbol name="plus" size={18} color={mutedForeground} />
            </View>
            <Text size="xs" muted>
              Add
            </Text>
          </HapticPressable>
        ) : null}
      </View>
    </ScrollView>
  );
}
