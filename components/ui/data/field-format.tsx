import React, { type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { formatDate, relativeDate } from "@/lib/format";
import { formatLabel } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { Price } from "@/components/ui/price";
import { StatusPill } from "@/components/ui/status-pill";

/**
 * Shared field-resolution/formatting engine that `DataRow` and
 * `DataInfoCard` both render fields through, so a field looks and behaves
 * identically in either. Row-only concerns (pinned/avatar slots,
 * width-capacity fitting) stay in `data-row.tsx`.
 */

export type DataRowFieldType =
  | "text"
  | "date"
  | "datetime"
  | "number"
  | "currency"
  | "status"
  | "badge"
  | "tags"
  | "object"
  | "list";

export interface DataRowFieldConfig<T = unknown> {
  type?: DataRowFieldType;
  label?: string;
  hidden?: boolean;
  /** Always renders inline, exempt from the width-capacity cut (the row's
   * title/subtitle fields) — unlike default "persistent" fields, which can
   * overflow under width pressure. Row-only. */
  pinned?: boolean;
  /** Marks this field as the row's avatar, rendered via `Avatar` in the
   * leading slot instead of the normal pinned/persistent/additional
   * pipeline. Value must be `{ given?, family?, photoUrl? }`. At most one
   * per row (first one found wins). Row-only. */
  avatar?: boolean;
  /** Always overflows into the Accordion, regardless of available width.
   * Row-only. */
  additional?: boolean;
  bold?: boolean;
  /** Secondary text colour. DataRow defaults it on for a pinned field that
   * follows the title and isn't bold (the row's subtitle line). */
  muted?: boolean;
  /** Sort order among sibling fields — lower first, default 999. */
  order?: number;
  /** Declared width (px) used in the row capacity math — overrides the
   * per-type default width table for this field only. Row-only. */
  width?: number;
  /** Full override of rendered output — same "function overrides built-in
   * behavior" shape as DynamicForm's parser/pattern, simpler (one slot). */
  format?: (value: unknown, data: T) => ReactNode;
  /** currency type only. */
  currency?: string;
  /** object/list type — this section's own title override, resolved
   * independently per field the same way DynamicForm resolves each field's
   * own `label`. Falls back to `formatLabel(field.key)` when unset. */
  sectionTitle?: string;
  /** object/list type — hides the section title line entirely (Grid still renders). @default true */
  showSectionTitle?: boolean;
  /** object/list type — columns passed to Grid. @default 2 */
  columns?: number;
  /** Tappable-link affordance (e.g. "Bill status" → "Check bill status").
   * Only applies to top-level scalar fields — nested object/list entries
   * are always static. */
  onPress?: (data: T) => void;
  /** list type — label for each repeated group, mirrors DynamicForm's
   * ListField `itemLabel` fallback. */
  itemLabel?: (item: unknown, index: number) => string;
}

export type DataRowConfig<T extends object = Record<string, unknown>> = Partial<
  Record<keyof T, DataRowFieldConfig<T>>
>;

export interface ResolvedDataRowField<T> extends DataRowFieldConfig<T> {
  key: string;
  value: unknown;
}

export function inferType(value: unknown): DataRowFieldType {
  if (value == null) return "text"; // can't infer from null — needs explicit type
  if (Array.isArray(value)) {
    if (value.length === 0) return "tags";
    return typeof value[0] === "object" && value[0] !== null ? "list" : "tags";
  }
  if (typeof value === "object") return "object";
  if (typeof value === "number") return "number";
  return "text";
}

export function isSectionType(type: DataRowFieldType): boolean {
  return type === "object" || type === "list";
}

export function fieldType<T>(field: ResolvedDataRowField<T>): DataRowFieldType {
  return field.type ?? inferType(field.value);
}

export function byOrder<T>(
  a: DataRowFieldConfig<T>,
  b: DataRowFieldConfig<T>,
): number {
  return (a.order ?? 999) - (b.order ?? 999);
}

export function resolveFields<T extends object>(
  data: T,
  config: DataRowConfig<T> | undefined,
): ResolvedDataRowField<T>[] {
  return (Object.keys(data) as (keyof T)[])
    .map((key) => ({
      key: key as string,
      value: (data as Record<string, unknown>)[key as string],
      ...(config?.[key] ?? {}),
    }))
    .filter((f) => !f.hidden);
}

// RN has no cheap pre-layout text measurement, so widths default per type
// (`config[key].width` overrides one field). object/list never reach this
// table — they're always section-rendered, not width-fit.
export const DEFAULT_FIELD_WIDTH: Record<DataRowFieldType, number> = {
  text: 120,
  date: 150,
  datetime: 190,
  number: 70,
  currency: 90,
  status: 110,
  badge: 90,
  tags: 160,
  object: 0,
  list: 0,
};

export function Pill({ children }: { children: ReactNode }) {
  return (
    <View className="self-start rounded-full bg-muted px-2.5 py-1">
      <Text className="text-xs text-muted-foreground">{children}</Text>
    </View>
  );
}

export function formatFieldValue<T>(
  field: ResolvedDataRowField<T>,
  data: T,
): ReactNode {
  // The tappable-link case bypasses the type-based formatter entirely — the
  // value itself is the link's own display text (e.g. "Check bill status"),
  // not raw data to reformat.
  if (field.onPress) {
    const onPress = field.onPress;
    return (
      <Pressable onPress={() => onPress(data)} accessibilityRole="button">
        <Text className="text-sm text-primary underline" numberOfLines={1}>
          {String(field.value ?? "—")}
        </Text>
      </Pressable>
    );
  }
  if (field.format) return field.format(field.value, data);

  const type = fieldType(field);
  const boldCls = field.bold ? "font-semibold" : undefined;

  switch (type) {
    case "date":
      if (!field.value) {
        return (
          <Text className="text-sm italic text-muted-foreground">Never</Text>
        );
      }
      return (
        <Text className={cn("text-sm text-foreground", boldCls)}>
          {formatDate(field.value as string | null | undefined)}
        </Text>
      );
    case "datetime": {
      const abs = formatDate(field.value as string | null | undefined);
      if (abs === "Never") {
        return (
          <Text className="text-sm italic text-muted-foreground">Never</Text>
        );
      }
      return (
        <Text className={cn("text-sm text-foreground", boldCls)}>
          {abs} ·{" "}
          <Text className="text-muted-foreground">
            {relativeDate(field.value as string | null | undefined)}
          </Text>
        </Text>
      );
    }
    case "currency":
      return (
        <Price
          amount={typeof field.value === "number" ? field.value : 0}
          currency={field.currency}
          textClassName="text-sm"
        />
      );
    case "status":
      return <StatusPill status={String(field.value ?? "")} size="sm" />;
    case "badge":
      return <Pill>{String(field.value ?? "—")}</Pill>;
    case "tags":
      return (
        <View className="flex-row flex-wrap gap-1.5">
          {(Array.isArray(field.value) ? field.value : []).map((v, i) => (
            <Pill key={i}>{String(v)}</Pill>
          ))}
        </View>
      );
    case "number":
      return (
        <Text className={cn("text-sm tabular-nums text-foreground", boldCls)}>
          {String(field.value ?? "—")}
        </Text>
      );
    default:
      return (
        <Text
          className={cn(
            "text-sm",
            field.muted ? "text-muted-foreground" : "text-foreground",
            boldCls,
          )}
          numberOfLines={1}
        >
          {String(field.value ?? "—")}
        </Text>
      );
  }
}

/** Overflowed-scalar / nested-entry grid cell — a labeled field, formatted
 * per `formatFieldValue`. Used by DataRow's own accordion Grid sections and
 * by DataInfoCard's top-level field Grid alike. */
export function DataGridCell<T>({
  field,
  data,
}: {
  field: ResolvedDataRowField<T>;
  data: T;
}) {
  const label = field.label ?? formatLabel(field.key);
  return (
    <View className="gap-1">
      <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Text>
      {formatFieldValue(field, data)}
    </View>
  );
}
