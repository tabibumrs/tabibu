import React from "react";
import { View, ScrollView } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/utils";

/**
 * Horizontal filter pills (design.md §5) — the All / Active / New … row used to
 * filter lists (patient registry, lab worklist, etc.). Built on PanelUI's
 * `Chip`, which is documented for exactly this — "a filter, a tag, or a
 * removable token" — via its `selected`/`onPress` pairing. Reuse this
 * everywhere a list is filtered so the pattern reads identically across
 * modules.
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
          <Chip
            key={opt.value}
            variant={active ? "primary" : "outline"}
            selected={active}
            onPress={() => onChange(opt.value)}
            className="h-9 flex-row items-center gap-1.5 rounded-full px-4"
          >
            <Chip.Label>{opt.label}</Chip.Label>
            {opt.count != null ? (
              <Chip.Label
                className={cn(
                  "text-xs tabular-nums",
                  active ? "text-primary-foreground/80" : "text-muted-foreground",
                )}
              >
                {opt.count}
              </Chip.Label>
            ) : null}
          </Chip>
        );
      })}
    </ScrollView>
  );
}
