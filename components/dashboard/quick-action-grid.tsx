import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Grid } from "@/components/ui/grid";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useVisibleModules } from "@/hooks/use-visible-modules";
import { MODULES, type ScreenModule } from "@/lib/modules";
import { useThemeColor } from "@/hooks/use-theme-color";

/**
 * Dashboard quick actions (design.md §5.6) — the default dashboard is a grid of
 * actions, NOT metric cards. Derived from the module registry: every accessible
 * module that declares a `quickAction` becomes a tile. Stats live only in the
 * Admin dashboard.
 *
 * `needsPatient` actions are routed to the module screen for now; once the
 * spotlight patient-select mode lands they should open it first.
 */
interface QuickActionGridProps {
  onAction?: (module: ScreenModule, needsPatient: boolean) => void;
}

export function QuickActionGrid({ onAction }: QuickActionGridProps) {
  const router = useRouter();
  const visibleModules = useVisibleModules();
  const { select } = useBreakpoint();
  const columns = select({ xs: 2, sm: 3, lg: 4 }) ?? 2;
  const primaryColor = useThemeColor("primary");

  const actions = useMemo(
    () => visibleModules.filter((id) => MODULES[id].quickAction),
    [visibleModules],
  );

  const handlePress = (id: ScreenModule) => {
    const needsPatient = !!MODULES[id].quickAction?.needsPatient;
    if (onAction) return onAction(id, needsPatient);
    router.navigate((id === "dashboard" ? "/" : `/${id}`) as any);
  };

  return (
    <View className="gap-3">
      <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Quick actions
      </Text>
      <Grid
        data={actions}
        columns={columns}
        gap={12}
        keyExtractor={(id) => id}
        scrollEnabled={false}
        renderItem={({ item: id }) => {
          const a = MODULES[id].quickAction!;
          return (
            <HapticPressable
              onPress={() => handlePress(id)}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              style={tileStyles.tile}
              className="rounded-2xl border border-border bg-card p-5 active:opacity-80 border-continuous"
            >
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-accent border-continuous">
                <IconSymbol
                  name={a.sfSymbol as any}
                  size={22}
                  color={primaryColor}
                />
              </View>
              <Text className="mt-4 text-base font-semibold text-foreground">
                {a.label}
              </Text>
              <Text className="mt-0.5 text-xs text-muted-foreground">
                {MODULES[id].label}
              </Text>
            </HapticPressable>
          );
        }}
      />
    </View>
  );
}

const tileStyles = StyleSheet.create({
  tile: {
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
});
