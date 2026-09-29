import React from "react";
import { View, Text } from "react-native";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { Pagination } from "@/components/ui/pagination";
import { Select, type SelectOption } from "@/components/ui/select";
import type { ListMeta } from "@/types/api";
import { cn } from "@/lib/utils";

/** Backend-wide constants (`pkg/listquery.DefaultPerPage`/`MaxPerPage`) —
 * every `List*` endpoint shares the same default/ceiling, so this option
 * set isn't per-endpoint config the way sort/filter fields are. */
const PER_PAGE_OPTIONS: SelectOption[] = [
  { label: "10 per page", value: "10" },
  { label: "20 per page", value: "20" },
  { label: "50 per page", value: "50" },
  { label: "100 per page", value: "100" },
];

export interface DataFooterProps {
  /** The `meta` half of a list response's `options` (`types/api.ts`'s
   * `ListOptions.meta`). `undefined`/`null` — a result set that never
   * defined pagination, or hasn't loaded yet — renders nothing, rather than
   * an empty/broken pagination bar. */
  meta?: ListMeta | null;
  /** Wiring is the caller's job — this component only reports intent. */
  onPageChange?: (page: number) => void;
  onPerPageChange?: (perPage: number) => void;
  className?: string;
}

/**
 * Drop-in `ListFooterComponent` for any `ScreenLayoutFlashList` rendering a
 * backend list response — wraps `Pagination` (components/ui/pagination) and
 * adds the two pieces of chrome a paginated list needs beyond page numbers:
 * an item-range summary and a page-size picker, both md+ only (no room for
 * either on a narrow list row). Purely presentational for now — callers
 * wire `onPageChange`/`onPerPageChange` into a real `fetch*(params)` call
 * once that plumbing lands; this only needs `meta` to render correctly.
 */
export function DataFooter({
  meta,
  onPageChange,
  onPerPageChange,
  className,
}: DataFooterProps) {
  const { md } = useBreakpoint();

  if (!meta) return null;

  const { page, per_page, total, total_pages } = meta;
  const rangeStart = total === 0 ? 0 : (page - 1) * per_page + 1;
  const rangeEnd = Math.min(page * per_page, total);

  const pagination = (
    <Pagination
      count={total_pages}
      page={page}
      onPageChange={(p) => onPageChange?.(p)}
      size="sm"
    />
  );

  if (!md) {
    return (
      <View className={cn("items-center px-4 py-3", className)}>
        {pagination}
      </View>
    );
  }

  return (
    <View
      className={cn(
        "flex-row items-center justify-between gap-3 px-4 py-3",
        className,
      )}
    >
      <Text className="w-40 text-xs tabular-nums text-muted-foreground">
        {total === 0
          ? "No results"
          : `Showing ${rangeStart}–${rangeEnd} of ${total}`}
      </Text>

      {pagination}

      <Select
        glass
        interactive
        radius={12}
        options={PER_PAGE_OPTIONS}
        value={String(per_page)}
        onValueChange={(v) => onPerPageChange?.(Number(v))}
        className="h-9 min-h-9 w-42 rounded-xl py-0 bg-transparent"
        contentClassName="min-w-42"
        presentation="overlay"
      />
    </View>
  );
}
