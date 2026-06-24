import React, { useMemo, useState } from "react";
import { View, Text, Pressable, Modal, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconSymbol } from "@/components/ui/icon-symbol";
import {
  MODULE_IDS,
  MODULES,
  type ModuleGroup,
  type ScreenModule,
} from "@/lib/modules";
import { MODULE_SUBJECT } from "@/lib/ability";
import { useAbilityStore } from "@/store/ability-store";
import { useWorkspaceStore } from "@/store/workspace-store";
import { DEPARTMENT_PRESETS } from "@/lib/departments";

const GROUP_ORDER: ModuleGroup[] = ["Clinical", "Diagnostics", "Insights", "System"];
// dashboard + settings are always present and can't be removed.
const ALWAYS_PINNED: ScreenModule[] = ["dashboard", "settings"];

/**
 * "Apps" — the module launcher (design.md §5.2). Opens from the hero top-right
 * and lets the user add/remove modules from their sidebar (toggles stars in the
 * workspace store). The full catalog is always reachable here even when not
 * pinned to the rail.
 */
export function AppLauncher() {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const ability = useAbilityStore((s) => s.ability);
  const starred = useWorkspaceStore((s) => s.starred);
  const toggleStar = useWorkspaceStore((s) => s.toggleStar);
  const department = useWorkspaceStore((s) => s.department);
  const resetToPreset = useWorkspaceStore((s) => s.resetToPreset);

  const grouped = useMemo(() => {
    const accessible = MODULE_IDS.filter((id) =>
      ability.can("view", MODULE_SUBJECT[id]),
    );
    return GROUP_ORDER.map((group) => ({
      group,
      modules: accessible.filter((id) => MODULES[id].group === group),
    })).filter((g) => g.modules.length > 0);
  }, [ability]);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Apps"
        className="h-10 w-10 items-center justify-center rounded-full border border-border bg-card active:opacity-80"
      >
        <IconSymbol name="square.grid.2x2.fill" size={17} color="#71717a" />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 bg-black/40" onPress={() => setOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={{ marginTop: insets.top + 64, marginRight: 16, alignSelf: "flex-end" }}
            className="w-80 max-w-[90%] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            <View className="border-b border-border px-4 py-3">
              <Text className="text-base font-bold text-foreground">Apps</Text>
              <Text className="text-xs text-muted-foreground">
                Add modules to your sidebar
              </Text>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingVertical: 6 }}>
              {grouped.map(({ group, modules }) => (
                <View key={group} className="px-2 py-1">
                  <Text className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group}
                  </Text>
                  {modules.map((id) => {
                    const pinned = ALWAYS_PINNED.includes(id);
                    const on = pinned || starred.includes(id);
                    return (
                      <Pressable
                        key={id}
                        onPress={() => !pinned && toggleStar(id)}
                        disabled={pinned}
                        className="flex-row items-center gap-3 rounded-xl px-2 py-2 active:bg-accent"
                      >
                        <View className="h-9 w-9 items-center justify-center rounded-xl bg-accent">
                          <IconSymbol name={MODULES[id].sfSymbol as any} size={18} color="#7C3AED" />
                        </View>
                        <Text className="flex-1 text-sm font-medium text-foreground">
                          {MODULES[id].label}
                        </Text>
                        {pinned ? (
                          <Text className="text-[11px] text-muted-foreground">Pinned</Text>
                        ) : (
                          <IconSymbol
                            name={on ? "star.fill" : "star"}
                            size={18}
                            color={on ? "#7C3AED" : "#a1a1aa"}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>

            <Pressable
              onPress={resetToPreset}
              className="border-t border-border px-4 py-2.5 active:bg-accent"
            >
              <Text className="text-xs font-medium text-primary">
                Reset to {DEPARTMENT_PRESETS[department].label} default
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
