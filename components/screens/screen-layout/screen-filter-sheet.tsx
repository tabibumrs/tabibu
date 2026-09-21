import { useEffect, useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import {
  DynamicForm,
  type FieldConfig,
  type FieldOverrides,
  type FormValues,
} from "@/components/ui/dynamic-form";
import { Button } from "@/components/ui/button";
import { enumOptions, stripBlank, toFilterQueryParams } from "@/lib/forms";
import { useReferenceStore } from "@/store/reference-store";
import type { FilterOption, SortOption } from "@/types/api";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useScreenLayout } from "./screen-layout-context";

/** Prepended to every select field's options — picking it sets "" which
 * stripBlank/buildQueryString treat as absent, letting a user clear a
 * filter with no separate affordance. */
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
    // Every select-type field (inferred or from fieldOverrides) gets an
    // "Any" option prepended, so a value can always be un-picked.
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

/** "Sort by" select, plus (once picked) a value control matching that
 * field's type, plus a shared Order select. Recomputed every render since
 * it depends on the current draft "sort" value, not just the static
 * catalog. */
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
  const enums = useReferenceStore((s) => s.enums);

  const activeKey = ctx.activeTab;
  // ctx.filterSheetRef (context-sourced, not local useRef) confuses the
  // rule's static analysis into flagging unrelated property access here —
  // same false positive as action-button.tsx.
  // eslint-disable-next-line react-hooks/refs
  const activeConfig = config.filters?.[activeKey];
  // eslint-disable-next-line react-hooks/refs
  const appliedValues = ctx.filterValues[activeKey];

  const [values, setValues] = useState<FormValues>(appliedValues ?? {});

  useEffect(() => {
    setValues(appliedValues ?? {});
    // eslint-disable-next-line react-hooks/refs
  }, [activeKey, appliedValues]);

  if (!config.filters) return null;

  const fields = activeConfig?.fields ?? [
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
    ctx.filterSheetRef.current?.dismiss();
  }

  function apply() {
    // stripBlank drops any field left at "" (either never touched, or
    // explicitly reset to "Any") so neither the applied values nor the URL
    // carry a key for it.
    const params = stripBlank(toFilterQueryParams(values));
    ctx.setFilterValues(activeKey, params);

    // Set every field key this sheet knows about, not just ones present in
    // `values` — else a just-cleared value leaves a stale key in the URL.
    const routerParams: Record<string, string | undefined> = {};
    for (const field of fields) {
      const value = params[field.key];
      routerParams[field.key] = value != null ? String(value) : undefined;
    }
    router.setParams(routerParams);

    close();
  }

  // Clears only fields actually rendered here (from `fields`, not
  // hand-picked) — a hidden key like search's "query" or a tab preset like
  // visit_type_id stays untouched.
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
      // Forwarding a context-sourced ref straight to a `ref` prop, the
      // ordinary way to consume one; see the same false positive noted above.
      // eslint-disable-next-line react-hooks/refs
      ref={ctx.filterSheetRef}
      // DynamicForm's own scroll is unreliable against the sheet's
      // drag-vs-scroll handoff on Android — confining drag to the grabber
      // handle removes the competition entirely.
      dragHandleOnly={true}
      header={
        <View className="flex-row items-center justify-center w-full px-5 py-2">
          <Text className="text-base font-bold text-foreground">Filters</Text>
        </View>
      }
      footer={
        <View className="flex-row items-center justify-between px-5 py-3">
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
      snapPoints={["80%"]}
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
