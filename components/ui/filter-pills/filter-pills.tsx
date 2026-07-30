import React from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { cn } from "@/lib/utils";

/**
 * Horizontal filter pills (design.md §5) — the All / Active / New … row used to
 * filter lists (patient registry, lab worklist, etc.). Active pill is brand
 * violet; inactive pills are quiet outlined chips. Reuse this everywhere a list
 * is filtered so the pattern reads identically across modules.
 */
export interface FilterPillOption {
  label: string;
  value: string;
  /** Optional count shown after the label, e.g. "Active 12". */
  count?: number;
}

export interface FilterPillsProps {
  options: FilterPillOption[];
  value: string;
  onChange: (value: string) => void;
  /** Show a leading funnel button (decorative/affordance). @default true */
  showFilterIcon?: boolean;
  className?: string;
}

export function FilterPills({
  options,
  value,
  onChange,
  showFilterIcon = true,
  className,
}: FilterPillsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={{ alignItems: "center", gap: 8, paddingRight: 8 }}
      className={cn("grow-0", className)}
    >
      {showFilterIcon ? (
        <View className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card">
          <IconSymbol
            name="line.3.horizontal.decrease"
            size={16}
            color="#71717a"
          />
        </View>
      ) : null}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            className={cn(
              "h-9 flex-row items-center gap-1.5 rounded-full px-4 active:opacity-80",
              active ? "bg-primary" : "border border-border bg-card",
            )}
          >
            <Text
              className={cn(
                "text-sm font-semibold",
                active ? "text-primary-foreground" : "text-foreground",
              )}
            >
              {opt.label}
            </Text>
            {opt.count != null ? (
              <Text
                className={cn(
                  "text-xs font-semibold tabular-nums",
                  active
                    ? "text-primary-foreground/80"
                    : "text-muted-foreground",
                )}
              >
                {opt.count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
