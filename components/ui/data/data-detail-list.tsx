import React, { type ReactNode } from "react";
import { Text, View } from "react-native";
import { formatLabel } from "@/lib/forms";
import { cn } from "@/lib/utils";
import {
  formatFieldValue,
  inferType,
  type ResolvedDataRowField,
} from "./field-format";
import { useDebouncedWidth } from "./use-debounced-width";

export interface DataDetailItem {
  key: string;
  label: string;
  value: ReactNode;
}

/** Column count by measured width — one column on a phone, up to `max` as
 * the box widens. Each column needs roughly 320px before a long label and
 * its value stop fitting side by side. */
const COLUMN_MIN_WIDTH = 320;
const LABEL_WIDTH = 140;

/**
 * DataDetailList — the key–value list a record's secondary fields render
 * as: muted sentence-case label on the left, value beside it (the
 * clinical-record "Full name · Quivana Speck" layout). Shared by DataRow's
 * expanded body and DataInfoCard's view mode so a field reads the same in
 * either. Flows into up to `maxColumns` columns once it's wide enough.
 */
export function DataDetailList({
  items,
  maxColumns = 3,
  className,
}: {
  items: DataDetailItem[];
  maxColumns?: number;
  className?: string;
}) {
  const [width, onLayout] = useDebouncedWidth();
  const columns =
    width == null
      ? 1
      : Math.max(1, Math.min(maxColumns, Math.floor(width / COLUMN_MIN_WIDTH)));
  const perColumn = Math.ceil(items.length / columns);
  const groups = Array.from({ length: columns }, (_, c) =>
    items.slice(c * perColumn, (c + 1) * perColumn),
  ).filter((g) => g.length > 0);

  return (
    <View onLayout={onLayout} className={cn("flex-row gap-6", className)}>
      {groups.map((group, i) => (
        <View key={i} className="flex-1">
          {group.map((item) => (
            <DataDetailRow key={item.key} label={item.label}>
              {item.value}
            </DataDetailRow>
          ))}
        </View>
      ))}
    </View>
  );
}

export function DataDetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View className="flex-row items-start py-1.5">
      {/* Fixed, not a percentage of the column — on a wide row a
          percentage pushes the value a third of the screen away from its
          own label. */}
      <Text
        className="shrink-0 pr-3 text-sm text-muted-foreground"
        style={{ width: LABEL_WIDTH }}
        numberOfLines={2}
      >
        {label}
      </Text>
      <View className="min-w-0 flex-1">{children}</View>
    </View>
  );
}

/** Resolved fields → detail items, formatted through `formatFieldValue`. */
export function fieldDetailItems<T>(
  fields: ResolvedDataRowField<T>[],
  data: T,
): DataDetailItem[] {
  return fields.map((f) => ({
    key: f.key,
    label: f.label ?? formatLabel(f.key),
    value: formatFieldValue(f, data),
  }));
}

/** A nested object's entries → detail items, types inferred per value. */
export function entryDetailItems(
  entries: [string, unknown][],
): DataDetailItem[] {
  return entries.map(([k, v]) => {
    const resolved: ResolvedDataRowField<unknown> = {
      key: k,
      value: v,
      type: inferType(v),
    };
    return {
      key: k,
      label: formatLabel(k),
      value: formatFieldValue(resolved, undefined),
    };
  });
}
