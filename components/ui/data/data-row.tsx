import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { formatDate, relativeDate } from "@/lib/format";
import { formatLabel } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Avatar } from "@/components/ui/avatar";
import { Grid } from "@/components/ui/grid";
import { Price } from "@/components/ui/price";
import { StatusPill } from "@/components/ui/status-pill";
import { DataActions, fitPrimaryActions, type DataAction } from "./actions";

/** Expected shape of a field's value when its config marks `avatar: true` —
 * the caller pre-assembles this the same way it already pre-computes a
 * `name`/`subtitle` pinned field, rather than DataRow reaching into sibling
 * fields to reassemble it. */
interface AvatarFieldValue {
  given?: string;
  family?: string;
  photoUrl?: string;
}

/**
 * DataRow — config-driven, read-only row renderer (read-only counterpart to
 * components/ui/dynamic-form/dynamic-form.tsx's "infer from the data's own
 * shape, override per-key via config" engine). Renders a fixed set of
 * `pinned` fields (title/subtitle-style, always inline), as many
 * `persistent` fields as the row's measured width allows, and folds
 * everything else — explicitly `additional` fields, nested objects/arrays,
 * and persistent fields that didn't fit — into a single expandable
 * Accordion section, laid out via Grid.
 *
 * FlashList/virtualized-list consumers MUST give the element returned from
 * `renderItem` a stable `key` tied to the row's own id, e.g.
 * `renderItem={({ item }) => <DataRow key={item.id} id={item.id} data={item} .../>}`.
 * Accordion (components/ui/accordion) owns its expand state as internal
 * `useState` seeded once on mount, with no controlled `value` prop — without
 * a changed `key`, a cell recycled by FlashList across different data items
 * keeps the previous item's expand state, and a row can appear
 * "already expanded" purely from scroll position. This is a consumption
 * requirement DataRow cannot enforce on its own.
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
  /** Always renders inline, exempt from the width-capacity cut — for
   * exactly the row's title/subtitle-style fields. Not the same as the
   * default "persistent" behavior: a pinned field never overflows even
   * under width pressure; a persistent field can. */
  pinned?: boolean;
  /** Marks this field as the row's avatar — rendered via `Avatar` in the
   * leading slot, before the pinned fields, instead of going through the
   * normal pinned/persistent/additional pipeline (it never renders inline
   * as an ordinary field, and never overflows into the accordion). The
   * field's own value must be an `{ given?, family?, photoUrl? }` object
   * (see `AvatarFieldValue`). At most one field should be marked this way;
   * if several are, the first one found wins. The `leading` prop, when
   * supplied, always takes precedence over an avatar field — an explicit
   * override beats an inferred one. */
  avatar?: boolean;
  /** Always overflows into the Accordion, regardless of available width. */
  additional?: boolean;
  bold?: boolean;
  /** Sort order among sibling fields — lower first, default 999. */
  order?: number;
  /** Declared width (px) used in the capacity math — overrides the
   * per-type default width table for this field only. */
  width?: number;
  /** Full override of rendered output — same "function overrides built-in
   * behavior" shape as DynamicForm's parser/pattern, simpler (one slot). */
  format?: (value: unknown, data: T) => ReactNode;
  /** currency type only. */
  currency?: string;
  /** object/list type — this section's own title override, resolved
   * independently per field the same way DynamicForm resolves each field's
   * own `label`: `config.person.sectionTitle` only ever affects the
   * `person` section. Falls back to `formatLabel(field.key)` when unset. */
  sectionTitle?: string;
  /** object/list type — hides the section title line entirely (Grid still renders). @default true */
  showSectionTitle?: boolean;
  /** object/list type — columns passed to Grid. @default 2 */
  columns?: number;
  /** Tappable-link affordance (e.g. "Bill status" → "Check bill status").
   * Only applies to top-level scalar fields — nested object/list entries
   * are always static in this version. */
  onPress?: (data: T) => void;
  /** list type — label for each repeated group, mirrors DynamicForm's
   * ListField `itemLabel` fallback. */
  itemLabel?: (item: unknown, index: number) => string;
}

export type DataRowConfig<T extends object = Record<string, unknown>> = Partial<
  Record<keyof T, DataRowFieldConfig<T>>
>;

export interface DataRowProps<T extends object = Record<string, unknown>> {
  data: T;
  config?: DataRowConfig<T>;
  actions?: DataAction<T>[];
  /** Leading visual — Avatar for person-bearing rows, a ticket badge for
   * queue rows, etc. Deliberately data-agnostic (not hardcoded to
   * given/family name) so DataRow stays usable for non-person rows. */
  leading?: (data: T) => ReactNode;
  /** Whole-row tap-through (e.g. navigate to a detail screen). Scoped to
   * the pinned title/subtitle block only — AccordionItem's own trigger
   * Pressable already owns the rest of the row's tap surface (chevron,
   * persistent fields, background). */
  onPress?: (data: T) => void;
  /** Required when used inside a virtualized list — see this file's
   * top-of-file FlashList doc comment. */
  id?: string;
  className?: string;
}

// ─── Type inference (display-flavored, mirrors DynamicForm's inferType) ──

function inferType(value: unknown): DataRowFieldType {
  if (value == null) return "text"; // can't infer from null — needs explicit type
  if (Array.isArray(value)) {
    if (value.length === 0) return "tags";
    return typeof value[0] === "object" && value[0] !== null ? "list" : "tags";
  }
  if (typeof value === "object") return "object";
  if (typeof value === "number") return "number";
  return "text";
}

function isSectionType(type: DataRowFieldType): boolean {
  return type === "object" || type === "list";
}

// ─── Field resolution ──────────────────────────────────────────────────

interface ResolvedDataRowField<T> extends DataRowFieldConfig<T> {
  key: string;
  value: unknown;
}

function fieldType<T>(field: ResolvedDataRowField<T>): DataRowFieldType {
  return field.type ?? inferType(field.value);
}

function byOrder<T>(
  a: DataRowFieldConfig<T>,
  b: DataRowFieldConfig<T>,
): number {
  return (a.order ?? 999) - (b.order ?? 999);
}

function resolveFields<T extends object>(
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

// RN has no cheap pre-layout text measurement, so a type-driven default
// (a date column is always roughly the same width) handles the common case
// for free; `config[key].width` is the escape hatch for a field whose
// default is wrong. object/list never reach this table — they're always
// additional (see DataRow's classification below).
const DEFAULT_FIELD_WIDTH: Record<DataRowFieldType, number> = {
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

const FIELD_GAP = 16;
const ROW_GAP = 12;

// ─── Built-in formatters ──────────────────────────────────────────────

function Pill({ children }: { children: ReactNode }) {
  return (
    <View className="self-start rounded-full bg-muted px-2.5 py-1">
      <Text className="text-xs text-muted-foreground">{children}</Text>
    </View>
  );
}

function formatFieldValue<T>(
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
          className={cn("text-sm text-foreground", boldCls)}
          numberOfLines={1}
        >
          {String(field.value ?? "—")}
        </Text>
      );
  }
}

// ─── Overflowed-scalar / nested-entry grid cells ──────────────────────

function DataGridCell<T>({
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

/** Nested object/list entries are auto-inferred only — no per-nested-key
 * config (no `nestedConfig`) in this version. A field needing a tappable
 * link or a custom formatter should be modeled as a flat top-level field
 * instead (the same flattening the migration-proof example already does),
 * not nested inside an object/list section. */
function NestedCell({ label, value }: { label: string; value: unknown }) {
  const resolved: ResolvedDataRowField<unknown> = {
    key: label,
    value,
    type: inferType(value),
  };
  return (
    <View className="gap-1">
      <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Text>
      {formatFieldValue(resolved, undefined)}
    </View>
  );
}

// ─── Sections (nested object / nested list) ───────────────────────────

function ObjectSection<T extends object>({
  field,
}: {
  field: ResolvedDataRowField<T>;
}) {
  const title =
    field.showSectionTitle === false
      ? null
      : (field.sectionTitle ?? formatLabel(field.key));
  const entries = Object.entries(
    (field.value ?? {}) as Record<string, unknown>,
  );
  if (entries.length === 0) return null;
  return (
    <View className="gap-2 py-2">
      {title ? (
        <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </Text>
      ) : null}
      <Grid
        columns={field.columns ?? 2}
        data={entries}
        keyExtractor={([k]) => k}
        renderItem={({ item: [k, v] }) => (
          <NestedCell label={formatLabel(k)} value={v} />
        )}
        scrollEnabled={false}
      />
    </View>
  );
}

function ListSection<T extends object>({
  field,
}: {
  field: ResolvedDataRowField<T>;
}) {
  const title =
    field.showSectionTitle === false
      ? null
      : (field.sectionTitle ?? formatLabel(field.key));
  const items = Array.isArray(field.value)
    ? (field.value as Record<string, unknown>[])
    : [];
  if (items.length === 0) return null;
  return (
    <View className="gap-3 py-2">
      {title ? (
        <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </Text>
      ) : null}
      {items.map((item, i) => (
        <View key={i} className="gap-2">
          <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {field.itemLabel
              ? field.itemLabel(item, i)
              : `${title ?? formatLabel(field.key)} ${i + 1}`}
          </Text>
          <Grid
            columns={field.columns ?? 2}
            data={Object.entries(item)}
            keyExtractor={([k]) => k}
            renderItem={({ item: [k, v] }) => (
              <NestedCell label={formatLabel(k)} value={v} />
            )}
            scrollEnabled={false}
          />
        </View>
      ))}
    </View>
  );
}

// ─── Width measurement — debounced one rAF to avoid resize jitter ─────

function useDebouncedWidth(): [
  number | undefined,
  (e: LayoutChangeEvent) => void,
] {
  const [width, setWidth] = useState<number | undefined>(undefined);
  const raf = useRef<number | null>(null);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => setWidth(w));
  }, []);
  return [width, onLayout];
}

// ─── Row header (pinned block + persistent fields + actions) ─────────

function RowHeader<T extends object>({
  data,
  leading,
  pinnedFields,
  fittedFields,
  actions,
  md,
  onPress,
  onRowLayout,
  onPinnedLayout,
  actionsMaxWidth,
}: {
  data: T;
  /** Pre-resolved — either the `leading` prop already invoked with `data`,
   * or an `<Avatar/>` built from a config-declared avatar field. See
   * DataRow's own body for the resolution order. */
  leading?: ReactNode;
  pinnedFields: ResolvedDataRowField<T>[];
  fittedFields: ResolvedDataRowField<T>[];
  actions: DataAction<T>[];
  md: boolean;
  onPress?: (data: T) => void;
  onRowLayout: (e: LayoutChangeEvent) => void;
  onPinnedLayout: (e: LayoutChangeEvent) => void;
  actionsMaxWidth?: number;
}) {
  const pinnedContent = (
    <View className="flex-row items-center gap-3" onLayout={onPinnedLayout}>
      {leading}
      {pinnedFields.length > 0 ? (
        <View className="shrink gap-0.5">
          {pinnedFields.map((f) => (
            <View key={f.key}>{formatFieldValue(f, data)}</View>
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      className="flex-1 flex-row items-center justify-between gap-3"
      onLayout={onRowLayout}
    >
      {onPress ? (
        <Pressable
          onPress={() => onPress(data)}
          accessibilityRole="button"
          className="shrink-0"
        >
          {pinnedContent}
        </Pressable>
      ) : (
        pinnedContent
      )}

      {fittedFields.length > 0 || actions.length > 0 ? (
        <View
          className="flex-1 flex-row items-center justify-end"
          style={{ gap: FIELD_GAP }}
        >
          {fittedFields.length > 0 ? (
            <View className="flex-row items-center" style={{ gap: FIELD_GAP }}>
              {fittedFields.map((f) => (
                <View
                  key={f.key}
                  className="gap-0.5"
                  style={{
                    minWidth: f.width ?? DEFAULT_FIELD_WIDTH[fieldType(f)],
                  }}
                >
                  <Text
                    className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                    numberOfLines={1}
                  >
                    {f.label ?? formatLabel(f.key)}
                  </Text>
                  {formatFieldValue(f, data)}
                </View>
              ))}
            </View>
          ) : null}
          <DataActions
            actions={actions}
            data={data}
            md={md}
            maxWidth={actionsMaxWidth}
          />
        </View>
      ) : null}
    </View>
  );
}

// ─── DataRow ────────────────────────────────────────────────────────

export function DataRow<T extends object = Record<string, unknown>>({
  data,
  config,
  actions,
  leading,
  onPress,
  id,
  className,
}: DataRowProps<T>): React.ReactElement {
  const { md } = useBreakpoint();
  const [rowWidth, onRowLayout] = useDebouncedWidth();
  const [pinnedWidth, onPinnedLayout] = useDebouncedWidth();

  const remainingWidth =
    md && rowWidth != null && pinnedWidth != null
      ? Math.max(0, rowWidth - pinnedWidth - ROW_GAP)
      : undefined;

  const actionsList = useMemo(() => actions ?? [], [actions]);
  const actionsUsedWidth =
    md && actionsList.length > 0
      ? fitPrimaryActions(actionsList, remainingWidth).usedWidth
      : 0;
  const fieldsAvailableWidth = !md
    ? 0
    : remainingWidth == null
      ? undefined
      : Math.max(
          0,
          remainingWidth -
            actionsUsedWidth -
            (actionsUsedWidth > 0 ? ROW_GAP : 0),
        );

  const { avatarField, pinnedFields, fittedFields, overflowedFields } =
    useMemo(() => {
      const resolved = resolveFields(data, config);
      const avatar = resolved.find((f) => f.avatar);
      const withoutAvatar = avatar
        ? resolved.filter((f) => f !== avatar)
        : resolved;
      const pinned = withoutAvatar.filter((f) => f.pinned).sort(byOrder);
      const rest = withoutAvatar.filter((f) => !f.pinned);
      const alwaysAdditional = rest
        .filter((f) => f.additional || isSectionType(fieldType(f)))
        .sort(byOrder);
      const persistentCandidates = rest
        .filter((f) => !f.additional && !isSectionType(fieldType(f)))
        .sort(byOrder);

      if (!md) {
        return {
          avatarField: avatar,
          pinnedFields: pinned,
          fittedFields: [] as ResolvedDataRowField<T>[],
          overflowedFields: [...alwaysAdditional, ...persistentCandidates].sort(
            byOrder,
          ),
        };
      }

      let used = 0;
      const fitted: ResolvedDataRowField<T>[] = [];
      const widthOverflow: ResolvedDataRowField<T>[] = [];
      for (const f of persistentCandidates) {
        const w = f.width ?? DEFAULT_FIELD_WIDTH[fieldType(f)];
        const next = used + (fitted.length > 0 ? FIELD_GAP : 0) + w;
        if (fieldsAvailableWidth == null || next <= fieldsAvailableWidth) {
          fitted.push(f);
          used = next;
        } else {
          widthOverflow.push(f);
        }
      }
      return {
        avatarField: avatar,
        pinnedFields: pinned,
        fittedFields: fitted,
        overflowedFields: [...alwaysAdditional, ...widthOverflow].sort(byOrder),
      };
      // `config` is a caller-provided object literal in every observed call
      // site (no stable reference) — depending on `data`/`md`/
      // `fieldsAvailableWidth` alone (the values that actually change between
      // meaningful renders) avoids re-running this classification every render
      // for no reason.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, md, fieldsAvailableWidth]);

  const overflowedScalars = overflowedFields.filter(
    (f) => !isSectionType(fieldType(f)),
  );
  const overflowedObjects = overflowedFields.filter(
    (f) => fieldType(f) === "object",
  );
  const overflowedLists = overflowedFields.filter(
    (f) => fieldType(f) === "list",
  );
  const hasOverflow =
    overflowedScalars.length > 0 ||
    overflowedObjects.length > 0 ||
    overflowedLists.length > 0;

  // Explicit `leading` prop wins; otherwise an avatar-marked field (if any)
  // auto-renders as the leading visual.
  const resolvedLeading: ReactNode = leading
    ? leading(data)
    : avatarField
      ? (() => {
          const v = (avatarField.value ?? {}) as AvatarFieldValue;
          return (
            <Avatar
              given={v.given}
              family={v.family}
              photoUrl={v.photoUrl}
              size={36}
            />
          );
        })()
      : null;

  const header = (
    <RowHeader
      data={data}
      leading={resolvedLeading}
      pinnedFields={pinnedFields}
      fittedFields={fittedFields}
      actions={actionsList}
      md={md}
      onPress={onPress}
      onRowLayout={onRowLayout}
      onPinnedLayout={onPinnedLayout}
      actionsMaxWidth={remainingWidth}
    />
  );

  if (!hasOverflow) {
    // Nothing to expand — render the header directly, no Accordion at all
    // (an AccordionItem with an empty body would still show a chevron that
    // does nothing, which is worse than no chevron).
    return <View className={cn(className, !md && "px-4")}>{header}</View>;
  }

  return (
    <View className={cn(className, !md && "px-4")}>
      <Accordion type="single">
        <AccordionItem
          value={id ?? "row"}
          trigger={header}
          showBottomBorder={md}
          iconPosition={actionsList.length > 0 ? "left" : "right"}
        >
          {overflowedScalars.length > 0 ? (
            <Grid
              columns={2}
              data={overflowedScalars}
              keyExtractor={(f) => f.key}
              renderItem={({ item }) => (
                <DataGridCell field={item} data={data} />
              )}
              scrollEnabled={false}
            />
          ) : null}
          {overflowedObjects.map((f) => (
            <ObjectSection key={f.key} field={f} />
          ))}
          {overflowedLists.map((f) => (
            <ListSection key={f.key} field={f} />
          ))}
        </AccordionItem>
      </Accordion>
    </View>
  );
}
