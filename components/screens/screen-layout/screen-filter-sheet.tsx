import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import {
  BottomSheet,
  type BottomSheetMethods,
} from "@/components/ui/bottom-sheet";
import {
  DynamicForm,
  type FieldConfig,
  type FieldOverrides,
  type FormValues,
} from "@/components/ui/dynamic-form";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { enumOptions, stripBlank, toFilterQueryParams } from "@/lib/forms";
import { useReferenceStore } from "@/store/reference-store";
import type { FilterOption, SortOption } from "@/types/api";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useScreenLayout } from "./screen-layout-context";

/** Prepended to every select-type filter field's options — picking it sets
 * the field to "" (empty string), which stripBlank/buildQueryString both
 * already treat as "absent", so it's how a user cancels a single applied
 * filter without needing a separate per-field clear affordance. */
const ANY_OPTION = { label: "Any", value: "" };

/** FilterOption.type -> DynamicForm field type. Mirrors the backend's
 * pkg/listquery.FieldType enum (string | int | date | date_range | bool |
 * enum | uuid). date_range has no dedicated range UI yet — a single date
 * is an acceptable stand-in until one exists. */
function buildFilterFields(
  options: FilterOption[],
  enums: Record<string, string[]>,
  fieldOverrides: FieldOverrides | undefined,
): FieldConfig[] {
  return options.map((opt): FieldConfig => {
    const base = { key: opt.field, label: opt.label };
    const inferred: FieldConfig = (() => {
      switch (opt.type) {
        case "bool":
          return { ...base, type: "checkbox" };
        case "int":
          return { ...base, type: "number" };
        case "date":
        case "date_range":
          return { ...base, type: "date" };
        case "enum":
          return {
            ...base,
            type: "select",
            options: enumOptions(enums[opt.enum_name ?? ""] ?? []),
          };
        case "uuid":
        case "string":
        default:
          return { ...base, type: "text" };
      }
    })();
    const merged = { ...inferred, ...fieldOverrides?.[opt.field] };
    // Every select-type filter field (whether inferred from an enum or
    // supplied via fieldOverrides, e.g. department_id/visit_type_id) gets
    // an "Any" option prepended, so there's always a way to un-pick a
    // value already applied to this field.
    if (merged.type === "select" && merged.options) {
      return { ...merged, options: [ANY_OPTION, ...merged.options] };
    }
    return merged;
  });
}

/** SortOption.type -> DynamicForm field type, for the value control that
 * appears once a sort field is picked. No enum_name on SortOption (unlike
 * FilterOption), so an "enum" sort field falls back to text. */
function inferSortValueType(type: string | undefined): FieldConfig["type"] {
  switch (type) {
    case "bool":
      return "checkbox";
    case "int":
      return "number";
    case "date":
    case "date_range":
      return "date";
    case "string":
    case "uuid":
    default:
      return "text";
  }
}

/** "Sort by" field-name select, plus — once a field is picked — a second
 * control matching that field's own type (a date sort field reveals a
 * DatePicker, not just a plain string option), plus a shared Order select.
 * Recomputed on every render since it depends on the current draft value of
 * "sort", not just the static sortFields catalog. */
function buildSortFields(
  sortFields: SortOption[],
  selectedField: string | undefined,
): FieldConfig[] {
  if (sortFields.length === 0) return [];

  const sortSelect: FieldConfig = {
    key: "sort",
    label: "Sort by",
    type: "select",
    options: sortFields.map((f) => ({ label: f.label, value: f.field })),
  };
  const orderSelect: FieldConfig = {
    key: "order",
    label: "Order",
    type: "select",
    options: [
      { label: "Ascending", value: "asc" },
      { label: "Descending", value: "desc" },
    ],
  };

  const selected = sortFields.find((f) => f.field === selectedField);
  if (!selected) return [sortSelect, orderSelect];

  const valueField: FieldConfig = {
    key: selected.field,
    label: "Value",
    type: inferSortValueType(selected.type),
  };
  return [sortSelect, valueField, orderSelect];
}

interface ScreenFilterSheetProps {
  config: ScreenLayoutConfig;
}

export function ScreenFilterSheet({ config }: ScreenFilterSheetProps) {
  const ctx = useScreenLayout();
  const sheetRef = useRef<BottomSheetMethods>(null);
  const enums = useReferenceStore((s) => s.enums);

  const activeKey = ctx.activeTab;
  const activeConfig = config.filters?.[activeKey];
  const appliedValues = ctx.filterValues[activeKey];

  const [values, setValues] = useState<FormValues>(appliedValues ?? {});

  useEffect(() => {
    setValues(appliedValues ?? {});
  }, [activeKey, appliedValues]);

  useEffect(() => {
    if (ctx.isFilterExpanded) {
      sheetRef.current?.present();
    } else {
      sheetRef.current?.dismiss();
    }
  }, [ctx.isFilterExpanded]);

  if (!config.filters) return null;

  const fields =
    activeConfig?.fields ??
    [
      ...buildFilterFields(
        activeConfig?.options ?? [],
        enums,
        activeConfig?.fieldOverrides,
      ),
      ...buildSortFields(
        activeConfig?.sortFields ?? [],
        values.sort as string | undefined,
      ),
    ];

  function close() {
    ctx.setFilterExpanded(false);
  }

  function apply() {
    // stripBlank drops any field left at "" (either never touched, or
    // explicitly reset to "Any") so neither the applied values nor the URL
    // carry a key for it.
    const params = stripBlank(toFilterQueryParams(values));
    ctx.setFilterValues(activeKey, params);

    // Explicitly set every field key this sheet knows about, not just the
    // ones currently present in `values` — otherwise a value the user just
    // cleared would leave a stale key in the visible URL from a previous
    // apply.
    const routerParams: Record<string, string | undefined> = {};
    for (const field of fields) {
      const value = params[field.key];
      routerParams[field.key] = value != null ? String(value) : undefined;
    }
    router.setParams(routerParams);

    close();
  }

  // Clears only the fields actually rendered in this sheet (obtained from
  // `fields`, not hand-picked) — a hidden key like "query" (set by the
  // search takeover) or a hidden preset like a visit-type tab's own
  // visit_type_id stays untouched, since neither is part of what the user
  // sees or edited here.
  function reset() {
    const visibleKeys = fields.filter((f) => !f.hidden).map((f) => f.key);
    setValues((s) => {
      const next = { ...s };
      for (const key of visibleKeys) delete next[key];
      return next;
    });
  }

  return (
    <BottomSheet
      ref={sheetRef}
      onDismiss={close}
      header={
        <View className="flex-row items-center gap-3 border-b border-border px-5 py-4">
          <Text className="flex-1 text-base font-bold text-foreground">
            Filters
          </Text>
          <Pressable
            onPress={close}
            hitSlop={8}
            className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card"
          >
            <IconSymbol name="xmark" size={15} color="#71717a" />
          </Pressable>
        </View>
      }
      footer={
        <View className="flex-row items-center justify-between border-t border-border bg-card px-5 py-3">
          <Button
            variant="ghost"
            size="sm"
            onPress={reset}
            className="h-10 min-h-0 rounded-full px-5"
            textClassName="text-sm"
          >
            Reset
          </Button>
          <View className="flex-row gap-3">
            <Button
              variant="ghost"
              size="sm"
              onPress={close}
              className="h-10 min-h-0 rounded-full px-5"
              textClassName="text-sm"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onPress={apply}
              className="h-10 min-h-0 rounded-full px-6"
              textClassName="text-sm"
            >
              Apply
            </Button>
          </View>
        </View>
      }
    >
      <View style={{ padding: 20, gap: 16 }}>
        <DynamicForm
          fields={fields}
          values={values}
          onChange={(key, value) => setValues((s) => ({ ...s, [key]: value }))}
        />
      </View>
    </BottomSheet>
  );
}
