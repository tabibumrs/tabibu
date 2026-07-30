import React, { useMemo } from "react";
import {
  CommandMenu,
  type CommandItem,
} from "@/components/ui/command-menu/command-menu";
import { MODULE_IDS, MODULE_REGISTRY, type ScreenModule } from "@/lib/modules";
import { MODULE_SUBJECT } from "@/lib/ability";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { View, Text } from "react-native";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useUIStore } from "@/store/ui-store";
import { useAbilityStore } from "@/store/ability-store";
import { useRouter } from "expo-router";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useThemeColor } from "@/hooks/use-theme-color";

const ALWAYS_PINNED: ScreenModule[] = ["dashboard", "settings"];

// Module-level component so React's hook rules are satisfied and the component
// identity stays stable across SearchModal renders (no remount on each keystroke).
interface ModuleRowProps {
  item: CommandItem;
  onSelect: () => void;
}

function ModuleRow({ item, onSelect }: ModuleRowProps) {
  const starred = useUIStore((s) => s.starred);
  const toggleStar = useUIStore((s) => s.toggleStar);
  const primaryColor = useThemeColor("primary");

  const module = item.value as ScreenModule;
  const entry = MODULE_REGISTRY[module];
  const pinned = ALWAYS_PINNED.includes(module);
  const on = pinned || starred.includes(module);

  return (
    <View className="flex-row items-center gap-3 rounded-xl px-2 py-2 active:bg-accent border-continuous">
      <HapticPressable
        className="flex-1 flex-row items-center gap-3"
        onPress={onSelect}
      >
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-accent border-continuous">
          <IconSymbol
            name={entry.sfSymbol as any}
            size={18}
            color={primaryColor}
          />
        </View>
        <Text className="flex-1 text-sm font-medium text-foreground">
          {entry.label}
        </Text>
      </HapticPressable>

      <HapticPressable
        onPress={() => !pinned && toggleStar(module)}
        disabled={pinned}
        hitSlop={10}
      >
        {pinned ? (
          <Text className="text-[11px] text-muted-foreground">Pinned</Text>
        ) : (
          <IconSymbol
            name={on ? "star.fill" : "star"}
            size={18}
            color={on ? primaryColor : "#a1a1aa"}
          />
        )}
      </HapticPressable>
    </View>
  );
}

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SearchModal({ open, onOpenChange }: SearchModalProps) {
  const { select } = useBreakpoint();
  const router = useRouter();
  const ability = useAbilityStore((s) => s.ability);

  const items = useMemo<CommandItem[]>(
    () =>
      MODULE_IDS.filter((id) => ability.can("view", MODULE_SUBJECT[id])).map(
        (id) => ({
          value: id,
          label: MODULE_REGISTRY[id].label,
          group: MODULE_REGISTRY[id].group,
        }),
      ),
    [ability],
  );

  const onSelect = (value: string) => {
    router.navigate((value === "dashboard" ? "/" : `/${value}`) as any);
    onOpenChange(false);
  };

  return (
    <CommandMenu
      open={open}
      onOpenChange={onOpenChange}
      items={items}
      placeholder="Search modules, actions..."
      onSelect={onSelect}
      layout="list"
      minColumns={select({ xs: 1, sm: 2, md: 3 })}
      renderItem={(item, itemOnSelect) => (
        <ModuleRow item={item} onSelect={itemOnSelect} />
      )}
    />
  );
}
