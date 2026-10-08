import React, { useMemo, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { usePlatform } from "@/hooks/use-platform";
import { useThemeColor } from "@/hooks/use-theme-color";
import { formatLabel } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { Collapsible } from "@/components/ui/collapsible";
import { Avatar } from "@/components/ui/avatar";
import { Grid } from "@/components/ui/grid";
import { DataActions, fitPrimaryActions, type DataAction } from "./actions";
import {
  byOrder,
  DataGridCell,
  DEFAULT_FIELD_WIDTH,
  fieldType,
  formatFieldValue,
  inferType,
  isSectionType,
  resolveFields,
  type DataRowConfig,
  type ResolvedDataRowField,
} from "./field-format";
import { useDebouncedWidth } from "./use-debounced-width";
export type {
  DataRowConfig,
  DataRowFieldConfig,
  DataRowFieldType,
} from "./field-format";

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
 * dynamic-form.tsx's infer-from-data/override-via-config engine). Renders
 * `pinned` fields inline, as many `persistent` fields as row width allows,
 * and folds the rest (`additional` fields, nested objects/lists, overflowed
 * persistent fields) into an expandable Collapsible section.
 *
 * FlashList consumers MUST give `renderItem`'s element a stable `key` tied
 * to the row's id — Collapsible's expand state is internal `useState` with
 * no controlled `open` prop, so a key-less row recycled across items keeps
 * the previous item's expanded/collapsed state.
 */

export interface DataRowProps<T extends object = Record<string, unknown>> {
  data: T;
  config?: DataRowConfig<T>;
  actions?: DataAction<T>[];
  /** Leading visual — Avatar for person-bearing rows, a ticket badge for
   * queue rows, etc. Deliberately data-agnostic (not hardcoded to
   * given/family name) so DataRow stays usable for non-person rows. */
  leading?: (data: T) => ReactNode;
  /** Whole-row tap-through (e.g. navigate to a detail screen). Scoped to
   * the pinned title/subtitle block only — Collapsible.Trigger's own
   * Pressable already owns the rest of the row's tap surface (chevron,
   * persistent fields, background). */
  onPress?: (data: T) => void;
  /** Required when used inside a virtualized list — see this file's
   * top-of-file FlashList doc comment. */
  id?: string;
  className?: string;
  /**
   * "sm" (compact — pinned fields only, no persistent-field columns, no
   * bordered card) or "md" (persistent fields fitted into the remaining
   * width, overflow folds into a bordered/expandable card). Defaults to
   * whichever the current breakpoint implies (`useBreakpoint()`'s own
   * `md`), but can be forced either way — e.g. a caller embedding DataRow
   * in a narrow column on an otherwise-md+ screen.
   */
  variant?: "sm" | "md";
  /** Forwarded to the auto-rendered leading Avatar (a config field marked
   * `avatar: true`) — `"people"` swaps its flat fill for the theme-derived
   * gradient. Has no effect when `leading` is supplied instead (the caller
   * owns that visual directly). @default "default" */
  avatarVariant?: "default" | "people";
}

const FIELD_GAP = 16;
const ROW_GAP = 12;

/** Nested object/list entries are auto-inferred only (no `nestedConfig` in
 * this version) — a field needing a tappable link or custom formatter must
 * be modeled as a flat top-level field instead, by pre-flattening the data
 * before it reaches DataRow. */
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
                  className="gap-3"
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
  className,
  variant,
  avatarVariant = "default",
}: DataRowProps<T>): React.ReactElement {
  // `variant` overrides the breakpoint-derived default when given — every
  // `md`-branch below stays exactly as it was, just fed by this instead of
  // reading useBreakpoint() directly.
  const { md: isMdBreakpoint } = useBreakpoint();
  const md = variant ? variant === "md" : isMdBreakpoint;
  const [rowWidth, onRowLayout] = useDebouncedWidth();
  const [pinnedWidth, onPinnedLayout] = useDebouncedWidth();

  const remainingWidth =
    md && rowWidth != null && pinnedWidth != null
      ? Math.max(0, rowWidth - pinnedWidth - ROW_GAP)
      : undefined;

  const actionsList = useMemo(() => actions ?? [], [actions]);
  const actionsUsedWidth =
    md && actionsList.length > 0
      ? fitPrimaryActions(actionsList, remainingWidth, data).usedWidth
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
      // `config` is always a fresh object literal at call sites, so it's
      // omitted from deps — only `data`/`md`/`fieldsAvailableWidth` actually
      // change between renders that matter.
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
              size={42}
              variant={avatarVariant}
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
  const borderOffset = md ? 32 : 12;

  if (!hasOverflow) {
    // Nothing to expand — render the header directly, no Collapsible at all
    // (a trigger with an empty body would still show a chevron that does
    // nothing, which is worse than no chevron).
    return (
      <View
        className={cn(
          "min-h-14 rounded-3xl p-4",
          md && "bg-card mb-2",
          className,
        )}
      >
        {header}
        {!md && (
          <RowBottomBorder
            offSetDirection={avatarField ? "right" : undefined}
            borderOffset={avatarField ? 42 + borderOffset : undefined}
          />
        )}
      </View>
    );
  }

  return (
    <View className={cn("px-4 rounded-3xl", md && "bg-card mb-2", className)}>
      <Collapsible>
        <Collapsible.Trigger className="min-h-12">{header}</Collapsible.Trigger>
        <Collapsible.Content
          className={cn(md && (avatarField ? "pl-[6%]" : "pl-[2.5%]"))}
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
        </Collapsible.Content>
        {!md && (
          <RowBottomBorder
            offSetDirection={avatarField ? "right" : undefined}
            borderOffset={avatarField ? 42 + borderOffset : undefined}
          />
        )}
      </Collapsible>
    </View>
  );
}

/** Bottom hairline for an expandable row (RowHeader draws its own for the
 * non-expandable case). A plain className border-b can't inset one edge
 * independently (e.g. clear a leading avatar), hence an explicit View. */
function RowBottomBorder({
  offSetDirection,
  borderOffset,
}: {
  offSetDirection?: "left" | "right";
  borderOffset?: number;
}) {
  const borderColor = useThemeColor("border");
  const offsetStyle =
    offSetDirection && borderOffset
      ? offSetDirection === "right"
        ? { marginLeft: borderOffset }
        : { marginRight: borderOffset }
      : null;

  return (
    <View
      style={[
        {
          height: StyleSheet.hairlineWidth,
          backgroundColor: borderColor,
        },
        offsetStyle,
      ]}
    />
  );
}
