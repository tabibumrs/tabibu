import React from "react";
import { View } from "react-native";
import { Skeleton } from "@/components/ui/skeleton";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { cn } from "@/lib/utils";

export interface DataSkeletonRowProps {
  /** @default true */
  avatar?: boolean;
  /** @default 1 */
  fields?: number;
}

/**
 * A single loading-placeholder row, mirroring `DataRow`'s own rough shape
 * (leading avatar, pinned title/subtitle stack, a few inline fields)
 * closely enough that the swap to real content doesn't jump the layout
 * around. Meant to be swapped in for `DataRow` directly inside an existing
 * `ScreenLayoutFlashList`'s own `renderItem` while loading — reusing the
 * same list keeps its padding/background chrome intact, rather than
 * swapping out the whole list region for a differently-shaped tree.
 */
export function DataSkeletonRow({
  avatar = true,
  fields = 1,
}: DataSkeletonRowProps) {
  const { md } = useBreakpoint();
  return (
    <View
      className={cn(
        "flex-row items-center gap-3 px-4 py-3",
        // Matches a loaded DataRow: a card on md+, plain spacing on a phone.
        md && "mb-2 rounded-3xl bg-card",
      )}
    >
      {avatar ? <Skeleton className="h-9 w-9 rounded-full" /> : null}
      <View className="flex-1 gap-1.5">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-20" />
      </View>
      {Array.from({ length: fields }).map((_, i) => (
        <View key={i} className="hidden gap-1.5 md:flex">
          <Skeleton className="h-2.5 w-32" />
          <Skeleton className="h-3 w-20" />
        </View>
      ))}
    </View>
  );
}
