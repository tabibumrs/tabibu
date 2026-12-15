import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
} from "react";
import { View, Text, Pressable } from "react-native";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { deepClone } from "@/lib/utils";
import { cn } from "@/lib/cn";
import { formatLabel } from "@/lib/forms";
import { Field } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PasswordInput } from "@/components/ui/password-input";
import { PhoneInput } from "@/components/ui/phone-input";
import { MaskedInput } from "@/components/ui/masked-input";
import { OtpInput } from "@/components/ui/otp-input";
import { NumberInput } from "@/components/ui/number-input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, type SelectOption } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { RadioGroup } from "@/components/ui/radio-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TagsInput } from "@/components/ui/tags-input";
import { Collapsible } from "@/components/ui/collapsible";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Price } from "@/components/ui/price";
import { StatusPill } from "@/components/ui/status-pill";
import { useThemeColor } from "@/hooks/use-theme-color";
import { formatDate } from "@/lib/format";
import { useInsideBottomSheet } from "@/components/ui/bottom-sheet/bottom-sheet-context";
import { toast } from "@/components/ui/toast";

/**
 * DynamicForm — one config-driven form engine, two ways to get a field list:
 * `fields`/`values`/`onChange` for a list only known at runtime (e.g. vitals
 * from a concepts API), or `model`/`config`/`onChange` for a form mapping
 * 1:1 to a backend type, where field types are inferred from the model's
 * own values and `config` overrides per-key where inference isn't enough.
 */

/**
 * "screen" | "sheet" — same vocabulary as `FormDefinition.presentation`.
 * Set explicitly, or left to default from `useInsideBottomSheet()` (true ->
 * "sheet") when the form is rendered inside a BottomSheet without saying so
 * itself. Read by the `select` field type: a plain overlay Select measures
 * its trigger and portals its options assuming they share one native
 * window, which a `select` inside a *different* sheet's own native window
 * (TrueSheet) breaks — `presentation="sheet"` there stacks a second native
 * sheet instead, sidestepping the cross-window anchoring entirely.
 */
export type FormPresentation = "screen" | "sheet";
const FormPresentationContext = createContext<FormPresentation>("screen");

export type FieldType =
  | "text"
  | "textarea"
  | "password"
  | "phone"
  | "masked"
  | "otp"
  | "number"
  | "boolean"
  | "checkbox"
  | "date"
  | "select"
  | "async-select"
  | "radio-group"
  | "toggle-group"
  | "tags"
  | "list"
  | "object"
  /** read-only only — a pressable navigation row ("See all 15
   * transactions ›", "Get help ›"): label in the foreground, a chevron,
   * `onPress` on the whole row. */
  | "link";

/** Known format validators a field's `parser` override can select — see
 * `validateFields`. `"other"` opts into a caller-supplied `pattern` regex
 * instead of one of the built-in ones. */
export type FieldParserType = "email" | "phone" | "name" | "other";

/** Per-field customization — same shape whether reached via `config[key]` (model mode) or spread directly onto a `FieldConfig` (fields mode). */
export interface FieldOverride {
  type?: FieldType;
  label?: string;
  placeholder?: string;
  description?: string;
  required?: boolean;
  /** Render at half width (two per row on md+). */
  half?: boolean;
  hidden?: boolean;
  /** Sort position among siblings — lower first. A field that omits this
   * defaults to its own natural position, so only fields that need to move
   * (a small number toward the top, or one past the sibling count to push
   * it to the bottom) need to set it. */
  order?: number;
  disabled?: boolean;
  /** select | radio-group | toggle-group | tags (restricts tags to this finite pool instead of free text — see TagsInput's own `options` prop). */
  options?: SelectOption[];
  /** select | radio-group | toggle-group only. Once `options` loads, if the
   * field is still blank, auto-selects the first option whose label/value
   * case-insensitively contains this string. Fires once per field instance
   * — a user who deliberately clears it back to blank is never re-fought. */
  defaultMatch?: string;
  /** Shown before the value (text type only). */
  prefix?: string;
  /** Shown after the value (text/number types only) — e.g. "mmHg". */
  unit?: string;
  /** masked type. */
  mask?: string;
  preset?: "credit-card" | "phone" | "date";
  /** number | date types. */
  min?: number | Date;
  max?: number | Date;
  step?: number;
  errors?: string[];
  /** Validates the field's current value against a known format when it's
   * non-blank — blank is a `required`/`hasIncompleteListItem` concern, not
   * this one. `"other"` requires `pattern`. See `validateFields`. */
  parser?: FieldParserType;
  /** Custom validation regex — only read when `parser` is `"other"`. */
  pattern?: RegExp;
  /** Overrides the default message shown for this field's parser failure. */
  parserMessage?: string;
  /** object type — overrides for the nested DynamicForm's own fields. */
  nestedConfig?: FieldOverrides;
  /** object type, only relevant when the field is not `required`: "toggle" = Yes/No gate, "accordion" (default) = collapsed section. */
  nestedDisplay?: "toggle" | "accordion";
  /** list type — overrides applied to each row's own DynamicForm. */
  itemConfig?: FieldOverrides;
  /** list type — required: factory for a new row, so each gets its own object identity rather than a shared reference. */
  itemDefault?: () => unknown;
  itemLabel?: (item: unknown, index: number) => string;
  listMin?: number;
  listMax?: number;
  searchable?: boolean;
  /** async-select only, required — resolves a typed query to a page of
   * options against a remote source (e.g. the concept dictionary), instead
   * of `select`'s client-side filter over a fully preloaded `options`
   * array. Debounced internally; the field owns its own query/loading
   * state, so this is the only piece the caller supplies. */
  onSearch?: (query: string) => Promise<SelectOption[]>;
  /** async-select only — fires alongside `onChange` when the user actually
   * picks an option (not on clear), with that option's own label. `onChange`
   * only ever carries the value (every field type's contract), so a caller
   * that also wants the label — to store alongside the id for a later
   * `selectedLabel`, e.g. across a saved draft — reads it from here instead
   * of re-deriving it from a search result the field's own state discards. */
  onSelect?: (value: string, label: string) => void;
  /** async-select only — the display label for the field's current `value`,
   * e.g. a concept's resolved name from a previously-loaded entry or a
   * resumed draft. Without it, a value set from outside a live search (no
   * matching option in the last-fetched page) would show blank instead of
   * its name. */
  selectedLabel?: string;
  /** Renders the field as a display row (label left, formatted value
   * right) instead of a control — see `DynamicForm`'s own `readOnly` prop,
   * which sets this for every field at once. Booleans keep a live Switch. */
  readOnly?: boolean;
  /** read-only only — a grouping key: consecutive fields sharing it render
   * together on one rounded box. Never shown — boxes are untitled unless
   * the run's first field sets `sectionTitle`. */
  section?: string;
  /** read-only only — a heading above this field's box ("Price"). Only
   * read from the first field of a run; most boxes need none. */
  sectionTitle?: string;
  /** read-only only — renders an ⓘ after `sectionTitle`; pressing it
   * calls this (explain what the numbers mean). */
  sectionHint?: () => void;
  /** read-only only — `inline` (label left, value right) or `stacked`
   * (label above value). Defaults to inline, stacked for long values,
   * textareas, and fields with a trailing copy/edit action. */
  layout?: "inline" | "stacked";
  /** read-only only — a trailing copy glyph that copies `copyValue` (or
   * the displayed text) and confirms with a toast. The value is tinted. */
  copyable?: boolean;
  copyValue?: string;
  /** read-only only — a trailing pencil; the caller opens the editor. */
  onEdit?: () => void;
  /** read-only only — a glyph before a plain value (calendar, person). */
  valueIcon?: string;
  /** read-only only — shown struck-through before the value (a price
   * before its discount). Formatted like the value. */
  previousValue?: unknown;
  /** read-only only, `type: "link"` — what pressing the row does. */
  onPress?: () => void;
  /** read-only only — an avatar, flag or card image before the value. */
  media?: ReactNode;
  /** read-only only — how the value is displayed. Defaults from the field
   * type (`select` shows its option label, `date` a formatted date). */
  format?: "currency" | "datetime" | "date" | "status" | "number";
  /** read-only only, `format: "currency"` — ISO 4217 override. */
  currency?: string;
  /** read-only only — muted second line under the row, e.g. "2 × KES 500". */
  caption?: string;
  /** read-only only — makes the value a tinted, pressable link (Revolut's
   * "Download", a copy-to-clipboard icon). Shows `label` when the field
   * has no value of its own. */
  action?: { label: string; icon?: string; onPress: () => void };
  /** read-only only — renders the value in the row's emphasis weight (a
   * total line). */
  emphasis?: boolean;
}

export type FieldOverrides<T extends object = Record<string, unknown>> =
  Partial<Record<keyof T, FieldOverride>>;

/**
 * A field *declaration* — no `value`, since fields-mode's actual values live
 * in the separate `values` map (a field's own current value can change on
 * every keystroke; its declaration shouldn't need re-creating alongside it).
 */
export interface FieldConfig extends FieldOverride {
  key: string;
}

export type FormValues = Record<string, unknown>;

/** Internal-only: a FieldConfig merged with its current value, for the shared rendering pipeline both modes funnel into. */
interface ResolvedField extends FieldOverride {
  key: string;
  value: unknown;
}

export interface DynamicFormHandle<T> {
  getValue: () => T;
  /** Discards local edits, restoring the original `model` prop (deep-cloned again). */
  reset: () => void;
}

interface DynamicFormFieldsProps {
  fields: FieldConfig[];
  values: FormValues;
  onChange?: (key: string, value: unknown) => void;
  /** Every field renders as a display row — see `FieldOverride.readOnly`. */
  readOnly?: boolean;
  /** @default "screen", or "sheet" when useInsideBottomSheet() is true */
  presentation?: FormPresentation;
}

interface DynamicFormModelProps<T extends object> {
  model: T;
  config?: FieldOverrides<T>;
  onChange?: (model: T) => void;
  /** Every field renders as a display row — see `FieldOverride.readOnly`. */
  readOnly?: boolean;
  /** @default "screen", or "sheet" when useInsideBottomSheet() is true */
  presentation?: FormPresentation;
}

export type DynamicFormProps<T extends object = Record<string, unknown>> =
  DynamicFormFieldsProps | DynamicFormModelProps<T>;

// ─── Type inference ──────────────────────────────────────────────────────

/**
 * Falls back to "text" for `undefined`/`null` (nothing to introspect) —
 * give an optional `Date` field or an array that starts empty an explicit
 * `type` override instead of relying on inference.
 */
function inferType(value: unknown): FieldType {
  if (value instanceof Date) return "date";
  if (Array.isArray(value)) {
    if (value.length === 0) return "text";
    return typeof value[0] === "object" && value[0] !== null ? "list" : "tags";
  }
  if (value !== null && typeof value === "object") return "object";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "text";
}

export function hasAnyValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value !== "";
  if (typeof value === "number") return value !== 0;
  if (typeof value === "boolean") return value === true;
  if (value instanceof Date) return true;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") {
    return Object.values(value).some(hasAnyValue);
  }
  return true;
}

/**
 * True if some list item has a value (per `hasAnyValue`) in a *visible*
 * field but is missing a `required` visible field — the list itself can
 * stay entirely optional (zero items, or all blank), but a row the user
 * started filling in can't be left half-done. `hidden` fields never count
 * toward "touched"/"required", so bookkeeping fields can't falsely flag an
 * untouched row.
 */
export function hasIncompleteListItem<T extends object>(
  items: T[],
  itemConfig: FieldOverrides<T> | undefined,
): boolean {
  if (!itemConfig) return false;
  const visibleKeys = (Object.keys(itemConfig) as (keyof T)[]).filter(
    (k) => !itemConfig[k]?.hidden,
  );
  const requiredKeys = visibleKeys.filter((k) => itemConfig[k]?.required);
  if (requiredKeys.length === 0) return false;

  return items.some((item) => {
    const touched = visibleKeys.some((k) => hasAnyValue(item[k]));
    if (!touched) return false;
    return requiredKeys.some((k) => !hasAnyValue(item[k]));
  });
}

const PARSER_PATTERNS: Record<Exclude<FieldParserType, "other">, RegExp> = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  // Matches PhoneInput's own output shape (`${dialCode}${digits}`, e.g.
  // "+254712345678") — a leading "+", a non-zero first digit, 7-15 digits
  // total, loosely following E.164.
  phone: /^\+[1-9]\d{6,14}$/,
  // Letters (incl. common accents), spaces, apostrophes, periods, hyphens —
  // covers given/family names and initials without digits/other characters.
  name: /^[A-Za-zÀ-ÖØ-öø-ÿ'’.\- ]+$/,
};

const PARSER_MESSAGES: Record<Exclude<FieldParserType, "other">, string> = {
  email: "Enter a valid email address.",
  phone: "Enter a valid phone number.",
  name: "Only letters, spaces, apostrophes, periods, and hyphens are allowed.",
};

/**
 * Runs each field's `parser` against its current value in `model`,
 * returning one error message per field that fails a non-blank check —
 * validates *format* only, not *presence* (pair with a `required` check or
 * `hasIncompleteListItem` for that).
 */
export function validateFields<T extends object>(
  model: T,
  config: FieldOverrides<T> | undefined,
): Partial<Record<keyof T, string>> {
  if (!config) return {};
  const errors: Partial<Record<keyof T, string>> = {};
  for (const key of Object.keys(config) as (keyof T)[]) {
    const field = config[key];
    if (!field?.parser) continue;
    const value = model[key];
    if (typeof value !== "string" || value.trim() === "") continue;
    const pattern =
      field.parser === "other" ? field.pattern : PARSER_PATTERNS[field.parser];
    if (!pattern || pattern.test(value)) continue;
    errors[key] =
      field.parserMessage ??
      (field.parser === "other"
        ? "Invalid value."
        : PARSER_MESSAGES[field.parser]);
  }
  return errors;
}

function modelToFields<T extends object>(
  model: T,
  config?: FieldOverrides<T>,
): ResolvedField[] {
  return Object.keys(model).map((key) => ({
    key,
    value: (model as Record<string, unknown>)[key],
    ...(config?.[key as keyof T] ?? {}),
  }));
}

// ─── Per-field control rendering ─────────────────────────────────────────

/**
 * Overrides that strip a control's own chrome (border, background, padding,
 * fixed height) so it sits flush inside its FieldShell — the shell is the
 * field's one surface now, not the control.
 */
const BARE = "border-0 bg-transparent rounded-none px-0 py-0";
const BARE_INPUT = `${BARE} h-auto min-h-6`;

function renderControl(
  type: FieldType,
  field: ResolvedField,
  onChange: (value: unknown) => void,
  presentation: FormPresentation,
): ReactNode {
  const disabled = field.disabled;
  const strValue = typeof field.value === "string" ? field.value : "";

  switch (type) {
    case "textarea":
      return (
        <Textarea
          value={strValue}
          onChangeText={onChange}
          placeholder={field.placeholder}
          editable={!disabled}
          className={BARE}
        />
      );
    case "password":
      return (
        <PasswordInput
          value={strValue}
          onChangeText={onChange}
          placeholder={field.placeholder}
          editable={!disabled}
          variant="ghost"
          className={BARE_INPUT}
        />
      );
    case "phone":
      return (
        <PhoneInput
          value={strValue}
          onChangeText={onChange}
          editable={!disabled}
          variant="ghost"
          className={`${BARE} min-h-0`}
        />
      );
    case "masked":
      return (
        <MaskedInput
          value={strValue}
          mask={field.mask}
          preset={field.preset}
          onChangeText={(masked) => onChange(masked)}
          placeholder={field.placeholder}
          editable={!disabled}
          variant="ghost"
          className={`${BARE} min-h-0`}
        />
      );
    case "otp":
      return <OtpInput value={strValue} onChangeText={onChange} />;
    case "number":
      return (
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <NumberInput
              value={typeof field.value === "number" ? field.value : 0}
              onValueChange={onChange}
              min={typeof field.min === "number" ? field.min : undefined}
              max={typeof field.max === "number" ? field.max : undefined}
              step={field.step}
              editable={!disabled}
              className="border-0 bg-transparent"
            />
          </View>
          {field.unit ? (
            <Text className="text-sm text-muted-foreground">{field.unit}</Text>
          ) : null}
        </View>
      );
    case "boolean":
      return (
        <Switch
          value={!!field.value}
          onValueChange={onChange}
          disabled={disabled}
        />
      );
    case "checkbox":
      return (
        <Checkbox
          checked={!!field.value}
          onCheckedChange={onChange}
          disabled={disabled}
        />
      );
    case "date":
      return (
        <DatePicker
          value={field.value instanceof Date ? field.value : undefined}
          onChange={onChange}
          min={field.min instanceof Date ? field.min : undefined}
          max={field.max instanceof Date ? field.max : undefined}
          placeholder={field.placeholder}
          className={`${BARE} min-h-0`}
        />
      );
    case "select":
      return (
        <Select
          options={field.options ?? []}
          value={
            field.value == null || field.value === ""
              ? undefined
              : String(field.value)
          }
          onValueChange={onChange}
          placeholder={field.placeholder}
          searchable={field.searchable}
          className={BARE}
          disabled={disabled}
          presentation={presentation === "sheet" ? "sheet" : "overlay"}
        />
      );
    case "async-select":
      return (
        <AsyncSelectControl
          field={field}
          onChange={onChange}
          presentation={presentation === "sheet" ? "sheet" : "overlay"}
        />
      );
    case "radio-group":
      return (
        <RadioGroup value={strValue} onValueChange={onChange}>
          {(field.options ?? []).map((o) => (
            <RadioGroup.Item key={o.value} value={o.value} label={o.label} />
          ))}
        </RadioGroup>
      );
    case "toggle-group":
      return (
        <ToggleGroup value={strValue} onValueChange={onChange}>
          {(field.options ?? []).map((o) => (
            <ToggleGroupItem key={o.value} value={o.value}>
              {o.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      );
    case "tags":
      return (
        <TagsInput
          value={Array.isArray(field.value) ? (field.value as string[]) : []}
          onValueChange={onChange}
          placeholder={field.placeholder}
          disabled={disabled}
          options={field.options}
          searchable={field.searchable}
        />
      );
    case "text":
    default:
      return (
        <Input
          value={strValue}
          onChangeText={onChange}
          placeholder={field.placeholder}
          editable={!disabled}
          startContent={
            field.prefix ? (
              <Text className="text-sm text-muted-foreground">
                {field.prefix}
              </Text>
            ) : undefined
          }
          endContent={
            field.unit ? (
              <Text className="text-sm text-muted-foreground">
                {field.unit}
              </Text>
            ) : undefined
          }
          interactiveContent={false}
          variant="ghost"
          className={BARE_INPUT}
        />
      );
  }
}

const ASYNC_SELECT_DEBOUNCE_MS = 300;
const ASYNC_SELECT_MIN_QUERY_LENGTH = 2;

/**
 * async-select's control — a Combobox in server-search mode (`filter=
 * {false}`, controlled `inputValue`), debouncing `field.onSearch` itself so
 * every caller doesn't reimplement the same timer/stale-response guard.
 * `field.value`/`onChange` carry the picked option's *value* (e.g. a
 * concept uuid); the displayed text is separate local state, seeded from
 * `field.selectedLabel` so a value set from outside a live search (a
 * resumed draft, an existing entry) still shows its name instead of blank.
 */
function AsyncSelectControl({
  field,
  onChange,
  presentation,
}: {
  field: ResolvedField;
  onChange: (value: unknown) => void;
  presentation: "overlay" | "sheet";
}) {
  const onSearch = field.onSearch;
  const [query, setQuery] = useState(field.selectedLabel ?? "");
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  // Only reacts to selectedLabel *changing* (a pick, a resumed draft) — the
  // user's own typing drives `query` directly via onInputValueChange below,
  // never through this prop.
  useEffect(() => {
    if (field.selectedLabel !== undefined) setQuery(field.selectedLabel);
  }, [field.selectedLabel]);

  useEffect(() => {
    // Bumped unconditionally, before the early return below — otherwise
    // clearing the field (or backspacing under the minimum length) doesn't
    // invalidate a still-in-flight request for the *previous* query, and a
    // slow response for it can land after a since-cleared field already
    // reset `options`, silently repopulating a list nothing asked for
    // anymore. A short/empty query has to retire every older one just as
    // surely as a new search does.
    const id = ++requestId.current;
    if (!onSearch || query.trim().length < ASYNC_SELECT_MIN_QUERY_LENGTH) {
      setOptions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      onSearch(query).then((results) => {
        if (requestId.current !== id) return; // a newer keystroke superseded this request
        setOptions(results);
        setLoading(false);
      });
    }, ASYNC_SELECT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, onSearch]);

  return (
    <Combobox
      value={
        field.value == null || field.value === ""
          ? undefined
          : String(field.value)
      }
      onValueChange={(next) => {
        onChange(next);
        const option = options.find((o) => o.value === next);
        if (option) {
          setQuery(option.label);
          field.onSelect?.(option.value, option.label);
        }
      }}
      inputValue={query}
      onInputValueChange={setQuery}
      filter={false}
      loading={loading}
      placeholder={field.placeholder}
      disabled={field.disabled}
      clearable
      fieldClassName={BARE}
      presentation={presentation}
    >
      {options.map((o) => (
        <Combobox.Item key={o.value} value={o.value} label={o.label} />
      ))}
    </Combobox>
  );
}

// ─── Nested object (nestedDisplay: toggle | accordion) ──────────────────

function NestedObjectField({
  field,
  label,
  onChange,
}: {
  field: ResolvedField;
  label: string;
  onChange: (value: unknown) => void;
}) {
  const nested = (field.value ?? {}) as Record<string, unknown>;
  const [expanded, setExpanded] = useState(() => hasAnyValue(nested));

  const form = (
    <DynamicForm
      model={nested}
      config={field.nestedConfig}
      onChange={onChange}
    />
  );

  // Hiding something mandatory makes no sense — always render directly.
  if (field.required) {
    return (
      <View className="gap-2">
        <Field.Label>{label}</Field.Label>
        {form}
      </View>
    );
  }

  if ((field.nestedDisplay ?? "accordion") === "toggle") {
    return (
      <View className="gap-2">
        <Field.Label>{label}</Field.Label>
        <ToggleGroup
          value={expanded ? "yes" : "no"}
          onValueChange={(v) => setExpanded(v === "yes")}
        >
          <ToggleGroupItem value="yes">Yes</ToggleGroupItem>
          <ToggleGroupItem value="no">No</ToggleGroupItem>
        </ToggleGroup>
        {expanded ? form : null}
      </View>
    );
  }

  return (
    <Collapsible defaultOpen={expanded}>
      <Collapsible.Trigger>
        <Text className="flex-1 text-sm font-medium text-foreground">
          {label}
        </Text>
        <Collapsible.Indicator />
      </Collapsible.Trigger>
      <Collapsible.Content>{form}</Collapsible.Content>
    </Collapsible>
  );
}

// ─── List (array of objects) — repeatable rows ───────────────────────────

function ListField({
  field,
  label,
  onChange,
}: {
  field: ResolvedField;
  label: string;
  onChange: (value: unknown) => void;
}) {
  const items = Array.isArray(field.value) ? field.value : [];
  const min = field.listMin ?? 0;
  const max = field.listMax;
  const itemDefault = field.itemDefault;
  const canAdd = !!itemDefault && (max == null || items.length < max);

  function updateItem(i: number, updated: unknown) {
    const next = [...items];
    next[i] = updated;
    onChange(next);
  }
  function removeItem(i: number) {
    onChange(items.filter((_, idx) => idx !== i));
  }
  function addItem() {
    if (!itemDefault) return;
    onChange([...items, itemDefault()]);
  }

  return (
    <View className="gap-3">
      <Field.Label>{label}</Field.Label>
      {items.map((item, i) => (
        <View key={i} className="gap-2 p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {field.itemLabel ? field.itemLabel(item, i) : `${label} ${i + 1}`}
            </Text>
            {items.length > min ? (
              <Pressable
                onPress={() => removeItem(i)}
                hitSlop={8}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Remove"
              >
                <IconSymbol name="xmark" size={14} color="#71717a" />
              </Pressable>
            ) : null}
          </View>
          <DynamicForm
            model={item as Record<string, unknown>}
            config={field.itemConfig}
            onChange={(updated: Record<string, unknown>) =>
              updateItem(i, updated)
            }
          />
        </View>
      ))}
      {canAdd ? (
        <Pressable
          onPress={addItem}
          className="flex-row items-center justify-center gap-1.5 rounded-xl border border-dashed border-border py-2.5"
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={`Add ${label}`}
        >
          <IconSymbol name="plus" size={14} color="#71717a" />
          <Text className="text-sm font-medium text-muted-foreground">
            Add {label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ─── Field dispatch + layout ──────────────────────────────────────────────

function FieldRenderer({
  field,
  onChange,
}: {
  field: ResolvedField;
  onChange: (value: unknown) => void;
}) {
  const type = field.type ?? inferType(field.value);
  const label = field.label ?? formatLabel(field.key);
  const presentation = useContext(FormPresentationContext);

  // Guarded by a ref (not a dependency-array skip) so the defaultMatch
  // auto-select (see FieldOverride.defaultMatch) fires at most once per
  // mounted instance and never re-fights a user who clears the field back
  // to blank afterward.
  const appliedDefaultRef = useRef(false);
  useEffect(() => {
    if (appliedDefaultRef.current) return;
    if (
      !field.defaultMatch ||
      field.value ||
      !field.options?.length ||
      (type !== "select" && type !== "radio-group" && type !== "toggle-group")
    ) {
      return;
    }
    const needle = field.defaultMatch.toLowerCase();
    const match = field.options.find(
      (o) =>
        o.label.toLowerCase().includes(needle) ||
        o.value.toLowerCase().includes(needle),
    );
    if (match) {
      appliedDefaultRef.current = true;
      onChange(match.value);
    }
  }, [field.defaultMatch, field.options, field.value, type, onChange]);

  if (type === "object") {
    return (
      <NestedObjectField field={field} label={label} onChange={onChange} />
    );
  }
  if (type === "list") {
    return <ListField field={field} label={label} onChange={onChange} />;
  }

  const invalid = !!field.errors?.length;
  // Revolut's field structure: label and control share one rounded surface.
  // `bg-muted/50` — a shade off whatever it sits on, at half opacity, so a
  // field on a translucent (Glass/blurred) sheet still lets it show through.
  const shellClassName = cn(
    "gap-0.5 rounded-2xl bg-muted/80 px-4 py-2.5 border-continuous",
    invalid && "bg-danger-soft/50",
  );
  // Field.Label's own className reaches only its wrapper View — the text size
  // lives on Label.Text, so it's styled there explicitly.
  const labelClassName = "text-xs font-normal text-muted-foreground";
  // Description and errors sit below the shell, outside it — the shell is
  // only the field itself (label + control).
  const below = (
    <>
      {field.description ? (
        <Field.Description className="px-4">
          {field.description}
        </Field.Description>
      ) : null}
      <Field.Error errors={field.errors} className="px-4" />
    </>
  );

  // Checkbox/boolean read as a row — label left, control right — on the
  // same surface as every other field.
  if (type === "checkbox" || type === "boolean") {
    return (
      <View className="gap-1.5">
        <Field
          required={field.required}
          invalid={invalid}
          disabled={field.disabled}
          orientation="horizontal"
          className={cn(shellClassName, "py-3.5")}
        >
          <Field.Label className="flex-1">{label}</Field.Label>
          {renderControl(type, field, onChange, presentation)}
        </Field>
        {below}
      </View>
    );
  }

  return (
    <View className="gap-1.5">
      <Field
        required={field.required}
        invalid={invalid}
        disabled={field.disabled}
        className={type === "otp" ? "gap-1.5" : shellClassName}
      >
        <Field.Label>
          <Label.Text className={labelClassName} asteriskClassName="text-xs">
            {label}
          </Label.Text>
        </Field.Label>
        {renderControl(type, field, onChange, presentation)}
      </Field>
      {below}
    </View>
  );
}

function FieldList({
  fields,
  onFieldChange,
  readOnly,
}: {
  fields: ResolvedField[];
  onFieldChange: (key: string, value: unknown) => void;
  readOnly?: boolean;
}) {
  const { md } = useBreakpoint();
  const sorted = useMemo(() => {
    const visible = fields.filter((f) => !f.hidden);
    // A field with no explicit `order` defaults to its natural position
    // among visible siblings, so setting `order` on just one field resolves
    // relative to everyone else's natural position.
    return visible
      .map((f, i) => ({ f, i }))
      .sort((a, b) => {
        const orderA = a.f.order ?? a.i;
        const orderB = b.f.order ?? b.i;
        return orderA !== orderB ? orderA - orderB : a.i - b.i;
      })
      .map(({ f }) => f);
  }, [fields]);

  // Read-only fields are gathered into runs (consecutive fields sharing a
  // `section`), each run one card; editable fields stay individual blocks.
  const blocks = useMemo(() => {
    const out: (
      | { kind: "field"; field: ResolvedField }
      | { kind: "section"; key: string; title?: string; fields: ResolvedField[] }
    )[] = [];
    for (const field of sorted) {
      if (!(readOnly || field.readOnly)) {
        out.push({ kind: "field", field });
        continue;
      }
      const last = out[out.length - 1];
      if (last?.kind === "section" && last.title === field.section) {
        last.fields.push(field);
      } else {
        out.push({
          kind: "section",
          key: `section-${field.key}`,
          title: field.section,
          fields: [field],
        });
      }
    }
    return out;
  }, [sorted, readOnly]);

  return (
    <View className="flex-row flex-wrap" style={{ gap: 12 }}>
      {blocks.map((block) =>
        block.kind === "section" ? (
          <View key={block.key} style={{ width: "100%" }}>
            <ReadOnlySection
              fields={block.fields}
              onFieldChange={onFieldChange}
            />
          </View>
        ) : (
          <View
            key={block.field.key}
            style={{ width: block.field.half && md ? "48%" : "100%" }}
          >
            <FieldRenderer
              field={block.field}
              onChange={(v) => onFieldChange(block.field.key, v)}
            />
          </View>
        ),
      )}
    </View>
  );
}

// ─── Read-only rows ───────────────────────────────────────────────────────

function ReadOnlySection({
  fields,
  onFieldChange,
}: {
  fields: ResolvedField[];
  onFieldChange: (key: string, value: unknown) => void;
}) {
  const muted = useThemeColor("muted-foreground");
  const { sectionTitle: title, sectionHint: hint } = fields[0] ?? {};
  return (
    <View className="gap-2">
      {title ? (
        <View className="flex-row items-center gap-1.5 px-1 pt-2">
          <Text className="text-lg font-semibold text-foreground">{title}</Text>
          {hint ? (
            <Pressable
              onPress={hint}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`About ${title}`}
            >
              <IconSymbol name="info.circle" size={18} color={muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {/* Revolut's grouped detail box — one surface per run, rows
          unseparated: the box's rounding and each row's padding do the
          grouping, never a line. */}
      <View className="rounded-3xl bg-muted/80 px-4 py-1 border-continuous">
        {fields.map((field) => (
          <ReadOnlyRow
            key={field.key}
            field={field}
            onChange={(v) => onFieldChange(field.key, v)}
          />
        ))}
      </View>
    </View>
  );
}

/** Values longer than this stack under their label instead of sharing its
 * line — Revolut's "Reference / Sent from Revolut". */
const READ_ONLY_INLINE_MAX = 32;

function formatReadOnly(
  field: ResolvedField,
  type: FieldType,
  v: unknown,
): string | null {
  if (v == null || v === "") return null;
  if (field.format === "date" || type === "date") {
    return formatDate(v instanceof Date ? v.toISOString() : String(v));
  }
  if (field.format === "datetime") {
    const d = v instanceof Date ? v : new Date(String(v));
    if (Number.isNaN(d.getTime())) return String(v);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  if (type === "select" || type === "radio-group" || type === "toggle-group") {
    return field.options?.find((o) => o.value === String(v))?.label ?? String(v);
  }
  if (Array.isArray(v)) return v.map(String).join(", ");
  if (typeof v === "number") return v.toLocaleString("en-US");
  return String(v);
}

function readOnlyText(field: ResolvedField, type: FieldType): string | null {
  return formatReadOnly(field, type, field.value);
}

/** A 36pt glyph button at a row's trailing edge (copy, edit). */
function RowIconButton({
  icon,
  label,
  onPress,
  color,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  color: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-9 w-9 items-center justify-center active:opacity-60"
    >
      <IconSymbol name={icon as never} size={20} color={color} />
    </Pressable>
  );
}

function ReadOnlyRow({
  field,
  onChange,
}: {
  field: ResolvedField;
  onChange: (value: unknown) => void;
}) {
  const type = field.type ?? inferType(field.value);
  const label = field.label ?? formatLabel(field.key);
  const primary = useThemeColor("primary");
  const muted = useThemeColor("muted-foreground");
  const fg = useThemeColor("foreground");

  if (type === "boolean" || type === "checkbox") {
    return (
      <View className="flex-row items-center justify-between gap-4 py-3.5">
        <Text className="flex-1 text-base text-muted-foreground">{label}</Text>
        <Switch
          value={!!field.value}
          onValueChange={onChange}
          disabled={field.disabled}
        />
      </View>
    );
  }

  if (type === "link") {
    return (
      <Pressable
        onPress={field.onPress}
        disabled={field.disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        className="flex-row items-center justify-between gap-4 py-3.5 active:opacity-60"
      >
        <Text className="flex-1 text-base font-medium text-foreground">
          {label}
        </Text>
        <IconSymbol name="chevron.right" size={16} color={muted} />
      </Pressable>
    );
  }

  const text = readOnlyText(field, type);
  const tinted = !!field.copyable || !!field.action;
  const valueClassName = cn(
    "text-base",
    tinted ? "text-primary" : "text-foreground",
    field.emphasis ? "font-semibold" : "font-normal",
  );

  let valueNode: ReactNode;
  if (field.format === "status" && text) {
    valueNode = <StatusPill status={text} size="sm" />;
  } else if (field.format === "currency" && typeof field.value === "number") {
    valueNode = (
      <Price
        amount={field.value}
        currency={field.currency}
        textClassName={valueClassName}
      />
    );
  } else {
    valueNode = (
      <Text className={cn(valueClassName, !text && "text-muted-foreground")}>
        {text ?? (field.action ? field.action.label : "—")}
      </Text>
    );
  }

  // Leading pieces of the value: media, a glyph, a struck-through
  // previous value ("Ft 47,081 Ft 30,400").
  const valueIcon = field.action?.icon ?? field.valueIcon;
  const previousText =
    field.previousValue != null
      ? field.format === "currency" && typeof field.previousValue === "number"
        ? null
        : formatReadOnly(field, type, field.previousValue)
      : null;
  valueNode = (
    <View className="flex-row flex-wrap items-center justify-end gap-2">
      {field.media}
      {valueIcon ? (
        <IconSymbol
          name={valueIcon as never}
          size={18}
          color={tinted ? primary : fg}
        />
      ) : null}
      {field.previousValue != null ? (
        field.format === "currency" && typeof field.previousValue === "number" ? (
          <Price
            amount={field.previousValue}
            currency={field.currency}
            strikethrough
            textClassName="text-base text-muted-foreground"
          />
        ) : previousText ? (
          <Text className="text-base text-muted-foreground line-through">
            {previousText}
          </Text>
        ) : null
      ) : null}
      {valueNode}
    </View>
  );

  if (field.action) {
    const { action } = field;
    valueNode = (
      <Pressable
        onPress={action.onPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={action.label}
        className="active:opacity-60"
      >
        {valueNode}
      </Pressable>
    );
  }

  const copy = field.copyable
    ? async () => {
        // Loaded on demand: expo-clipboard resolves its native module on
        // import, so a top-level import would crash any build that predates
        // it — not just this button.
        try {
          const Clipboard = await import("expo-clipboard");
          await Clipboard.setStringAsync(field.copyValue ?? text ?? "");
          toast("Copied", { description: label });
        } catch {
          toast.error("Copy isn't available in this build");
        }
      }
    : undefined;
  const trailing = (
    <>
      {copy ? (
        <RowIconButton icon="doc.on.doc" label={`Copy ${label}`} onPress={copy} color={primary} />
      ) : null}
      {field.onEdit ? (
        <RowIconButton icon="pencil" label={`Edit ${label}`} onPress={field.onEdit} color={primary} />
      ) : null}
    </>
  );
  const hasTrailing = !!copy || !!field.onEdit;

  const stacked =
    field.layout === "stacked" ||
    (field.layout !== "inline" &&
      (type === "textarea" ||
        hasTrailing ||
        (text?.length ?? 0) > READ_ONLY_INLINE_MAX));

  const caption = field.caption ? (
    <Text
      className={cn(
        "mt-0.5 text-sm text-muted-foreground",
        !stacked && "text-right",
      )}
    >
      {field.caption}
    </Text>
  ) : null;

  if (stacked) {
    // Label over value; a copy/edit glyph sits at the trailing edge — beside
    // the label for an edit (Revolut's profile), centred on the value for a
    // copy (bank details).
    return (
      <View className="py-3.5">
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-sm text-muted-foreground">{label}</Text>
            <View className="items-start">{valueNode}</View>
            {caption}
          </View>
          {hasTrailing ? <View className="flex-row">{trailing}</View> : null}
        </View>
      </View>
    );
  }

  return (
    <View className="py-3.5">
      <View className="flex-row items-center justify-between gap-4">
        <Text className="shrink text-base text-muted-foreground">{label}</Text>
        <View className="shrink-0 items-end">{valueNode}</View>
      </View>
      {caption}
    </View>
  );
}

// ─── Fields mode ──────────────────────────────────────────────────────────

function FieldsDynamicForm({
  fields,
  values,
  onChange,
  readOnly,
}: DynamicFormFieldsProps) {
  const withValues = useMemo(
    () => fields.map((f) => ({ ...f, value: values[f.key] })),
    [fields, values],
  );
  return (
    <FieldList
      fields={withValues}
      onFieldChange={(key, value) => onChange?.(key, value)}
      readOnly={readOnly}
    />
  );
}

// ─── Model mode ───────────────────────────────────────────────────────────

function ModelDynamicForm<T extends object>({
  model,
  config,
  onChange,
  readOnly,
  formRef,
}: DynamicFormModelProps<T> & { formRef: Ref<DynamicFormHandle<T>> }) {
  // Clones on init so this component's own state is never the same object
  // reference as the caller's `model` prop — edits here can never mutate a
  // parent-owned/shared object, structurally, not just by convention.
  const [local, setLocal] = useState<T>(() => deepClone(model));

  useImperativeHandle(
    formRef,
    () => ({
      getValue: () => local,
      reset: () => setLocal(deepClone(model)),
    }),
    [local, model],
  );

  const fields = useMemo(() => modelToFields(local, config), [local, config]);

  function handleFieldChange(key: string, value: unknown) {
    const updated = { ...local, [key]: value } as T;
    setLocal(updated);
    onChange?.(updated);
  }

  return (
    <FieldList
      fields={fields}
      onFieldChange={handleFieldChange}
      readOnly={readOnly}
    />
  );
}

// ─── Dispatcher ───────────────────────────────────────────────────────────

function DynamicFormInner<T extends object>(
  props: DynamicFormProps<T>,
  ref: Ref<DynamicFormHandle<T>>,
) {
  const insideSheet = useInsideBottomSheet();
  const presentation = props.presentation ?? (insideSheet ? "sheet" : "screen");

  const form =
    "model" in props ? (
      <ModelDynamicForm
        model={props.model}
        config={props.config}
        onChange={props.onChange}
        readOnly={props.readOnly}
        formRef={ref}
      />
    ) : (
      <FieldsDynamicForm
        fields={props.fields}
        values={props.values}
        onChange={props.onChange}
        readOnly={props.readOnly}
      />
    );

  return (
    <FormPresentationContext.Provider value={presentation}>
      {form}
    </FormPresentationContext.Provider>
  );
}

export const DynamicForm = React.forwardRef(DynamicFormInner) as <
  T extends object = Record<string, unknown>,
>(
  props: DynamicFormProps<T> & { ref?: Ref<DynamicFormHandle<T>> },
) => React.ReactElement;
