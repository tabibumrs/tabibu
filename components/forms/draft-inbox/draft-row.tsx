import { Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { Alert } from "@/components/ui/alert";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { relativeTimeFromNow } from "@/lib/format";
import { useDraftsStore } from "@/store/drafts-store";
import { useUIStore } from "@/store/ui-store";
import type { DraftListRow } from "./flatten-drafts";

interface DraftRowProps {
  row: DraftListRow;
  /** ms, ticked by the panel's own interval — see draft-inbox.tsx. */
  nowMs: number;
  /** Collapses the pill before navigating to the resumed draft's screen. */
  onResume: () => void;
  /** Fired after a confirmed discard actually removes the entry — lets the
   * panel collapse itself if that was the last remaining draft. */
  onDiscarded?: () => void;
}

export function DraftRow({ row, nowMs, onResume, onDiscarded }: DraftRowProps) {
  const mutedColor = useThemeColor("muted-foreground");
  const fgColor = useThemeColor("foreground");
  const dangerColor = useThemeColor("danger");

  if (row.kind === "header") {
    return (
      <Text
        className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider"
        style={{ color: mutedColor }}
      >
        {row.label}
      </Text>
    );
  }

  const { moduleKey, entry } = row;

  function handleResume() {
    onResume();
    if (entry.presentation === "sheet") {
      useUIStore.getState().openFormSheet(entry.formId, entry.context);
      return;
    }
    router.push(entry.screen as Href);
  }

  function handleDiscard() {
    Alert.alert("Discard this draft?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          useDraftsStore.getState().discardEntry(moduleKey, entry.id);
          onDiscarded?.();
        },
      },
    ]);
  }

  return (
    <View className="flex-row items-center gap-1 px-4 py-1">
      <HapticPressable
        onPress={handleResume}
        accessibilityRole="button"
        accessibilityLabel={`Resume ${entry.label}`}
        className="min-w-0 flex-1 py-1"
      >
        <Text
          className="text-sm font-medium"
          style={{ color: fgColor }}
          numberOfLines={1}
        >
          {entry.label}
        </Text>
        {entry.subtitle ? (
          <Text
            className="mt-0.5 text-xs"
            style={{ color: mutedColor }}
            numberOfLines={1}
          >
            {entry.subtitle}
          </Text>
        ) : null}
        <Text className="mt-0.5 text-xs" style={{ color: mutedColor }}>
          Edited {relativeTimeFromNow(entry.updatedAt, nowMs)}
        </Text>
      </HapticPressable>
      <HapticPressable
        onPress={handleDiscard}
        accessibilityRole="button"
        accessibilityLabel="Discard draft"
        style={{ padding: 8 }}
      >
        <IconSymbol name="trash" size={18} color={dangerColor} />
      </HapticPressable>
    </View>
  );
}
