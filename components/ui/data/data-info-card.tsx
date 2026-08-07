import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Button } from "@/components/ui/button";
import { Grid } from "@/components/ui/grid";
import { DynamicForm, type FieldOverrides } from "@/components/ui/dynamic-form";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { cn } from "@/lib/utils";
import { DataActions, type DataAction } from "./actions";
import { DataGridCell, resolveFields, type DataRowConfig } from "./field-format";
import { useDebouncedWidth } from "./use-debounced-width";

/**
 * DataInfoCard — a titled section bound to *one* data object (read-only
 * counterpart's card-shaped sibling to DataRow), with optional inline
 * editing via DynamicForm and a placed, dynamically-sized action cluster.
 *
 * Card granularity: one card = one data object. A screen with several
 * related cards either (a) points two cards at the *same* object with
 * different `config`/`editConfig` (e.g. an Identity card and a Contact
 * Details card both bound to the same Person, showing different fields),
 * or (b) for a card whose content genuinely spans multiple backend
 * objects, the caller pre-flattens them into one merged view-model before
 * passing it as `data` — the same convention DataRow's own call sites
 * already use (e.g. `toPatientRowData` flattening Patient + Person). This
 * component never accepts more than one `data` object itself.
 *
 * `DataCard` (a future, separate component) will mirror DataRow's own
 * row-shaped rendering in card form — this component is not that; it's the
 * titled/editable section shape.
 */

export type DataInfoCardActionPlacement =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export interface DataInfoCardProps<T extends object> {
  title: string;
  /** SF Symbol name shown before the title. */
  icon?: string;
  data: T;
  /** View-mode field rendering — reuses DataRowFieldConfig, the same
   * field-resolution engine DataRow renders its own overflow Grid through. */
  config?: DataRowConfig<T>;
  /** Grid columns for view-mode fields. @default 2 */
  columns?: number;
  actions?: DataAction<T>[];
  /** @default "top-right" */
  actionPlacement?: DataInfoCardActionPlacement;
  /** DynamicForm field overrides for edit mode. */
  editConfig?: FieldOverrides<T>;
  /** Presence makes the card editable — an "Edit" action is auto-injected
   * at `actionPlacement`, toggling the card's own view↔edit state and
   * swapping its body for an embedded DynamicForm. */
  onSave?: (updated: T) => void | Promise<void>;
  /** External loading flag shown on the Save button while `onSave` resolves. */
  saving?: boolean;
  className?: string;
  /** Escape hatch — when set, skips `data`/`config` view-mode field
   * rendering and renders this instead (e.g. a stat-box summary bound to
   * `data`). Edit mode is unaffected — it always renders DynamicForm. */
  children?: ReactNode;
}

const HEADER_GAP = 12;

export function DataInfoCard<T extends object>({
  title,
  icon,
  data,
  config,
  columns = 2,
  actions,
  actionPlacement = "top-right",
  editConfig,
  onSave,
  saving,
  className,
  children,
}: DataInfoCardProps<T>) {
  const primaryColor = useThemeColor("primary");
  const { md } = useBreakpoint();
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [draft, setDraft] = useState<T>(data);
  const [headerWidth, onHeaderLayout] = useDebouncedWidth();
  const [titleWidth, onTitleLayout] = useDebouncedWidth();

  const editable = onSave != null;
  const isTop = actionPlacement === "top-left" || actionPlacement === "top-right";
  const isLeft = actionPlacement === "top-left" || actionPlacement === "bottom-left";

  function startEdit() {
    setDraft(data);
    setMode("edit");
  }
  function cancelEdit() {
    setMode("view");
  }
  async function save() {
    await onSave?.(draft);
    setMode("view");
  }

  const allActions: DataAction<T>[] = editable
    ? [
        ...(actions ?? []),
        { label: "Edit", icon: "pencil", onPress: startEdit, order: 999 },
      ]
    : (actions ?? []);

  // Same "measure the box, hand the number to fitPrimaryActions" dynamic
  // sizing DataRow's own header uses — headerWidth minus the title block's
  // own measured width is what's left for the action cluster.
  const headerActionsMaxWidth =
    isTop && md && headerWidth != null && titleWidth != null
      ? Math.max(0, headerWidth - titleWidth - HEADER_GAP)
      : undefined;

  const titleNode = (
    <View className="flex-row items-center gap-2" onLayout={onTitleLayout}>
      {icon ? (
        <IconSymbol name={icon as any} size={16} color={primaryColor} />
      ) : null}
      <Text className="text-base font-semibold text-foreground">{title}</Text>
    </View>
  );

  const fields = resolveFields(data, config);

  return (
    <View
      className={cn(
        "gap-3 rounded-2xl border border-border bg-card p-5 border-continuous",
        className,
      )}
    >
      {isTop ? (
        <View
          className={cn(
            "flex-row items-center justify-between gap-3",
            isLeft && "flex-row-reverse",
          )}
          onLayout={onHeaderLayout}
        >
          {titleNode}
          {mode === "view" && allActions.length > 0 ? (
            <DataActions
              actions={allActions}
              data={data}
              md={md}
              maxWidth={headerActionsMaxWidth}
            />
          ) : null}
        </View>
      ) : (
        titleNode
      )}

      {mode === "edit" ? (
        <DynamicForm<T> model={draft} config={editConfig} onChange={setDraft} />
      ) : children != null ? (
        children
      ) : (
        <Grid
          columns={columns}
          data={fields}
          keyExtractor={(f) => f.key}
          renderItem={({ item }) => <DataGridCell field={item} data={data} />}
          scrollEnabled={false}
        />
      )}

      {mode === "edit" ? (
        <View className="flex-row justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onPress={cancelEdit}
            className="h-9 min-h-0 rounded-full px-4"
            textClassName="text-sm"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onPress={save}
            loading={saving}
            className="h-9 min-h-0 rounded-full px-4"
            textClassName="text-sm"
          >
            Save
          </Button>
        </View>
      ) : !isTop && allActions.length > 0 ? (
        <View
          className={cn(
            "flex-row items-center",
            isLeft ? "justify-start" : "justify-end",
          )}
        >
          <DataActions actions={allActions} data={data} md={md} />
        </View>
      ) : null}
    </View>
  );
}
