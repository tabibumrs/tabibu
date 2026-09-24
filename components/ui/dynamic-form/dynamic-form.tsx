import React, {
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
import { formatLabel } from "@/lib/forms";
import { Field } from "@/components/ui/field";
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

/**
 * DynamicForm — one config-driven form engine, two ways to get a field list:
 * `fields`/`values`/`onChange` for a list only known at runtime (e.g. vitals
 * from a concepts API), or `model`/`config`/`onChange` for a form mapping
 * 1:1 to a backend type, where field types are inferred from the model's
 * own values and `config` overrides per-key where inference isn't enough.
 */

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
  | "object";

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
  onChange: (key: string, value: unknown) => void;
}

interface DynamicFormModelProps<T extends object> {
  model: T;
  config?: FieldOverrides<T>;
  onChange?: (model: T) => void;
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

function renderControl(
  type: FieldType,
  field: ResolvedField,
  onChange: (value: unknown) => void,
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
        />
      );
    case "password":
      return (
        <PasswordInput
          value={strValue}
          onChangeText={onChange}
          placeholder={field.placeholder}
          editable={!disabled}
        />
      );
    case "phone":
      return (
        <PhoneInput
          value={strValue}
          onChangeText={onChange}
          editable={!disabled}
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
          className="h-12 rounded-2xl border-continuous"
          presentation="overlay"
        />
      );
    case "async-select":
      return <AsyncSelectControl field={field} onChange={onChange} />;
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
}: {
  field: ResolvedField;
  onChange: (value: unknown) => void;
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
    if (!onSearch || query.trim().length < ASYNC_SELECT_MIN_QUERY_LENGTH) {
      setOptions([]);
      setLoading(false);
      return;
    }
    const id = ++requestId.current;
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
      className="h-12"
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
        <View
          key={i}
          className="gap-2 rounded-xl border border-border bg-card p-3 border-continuous"
        >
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

  // Checkbox/boolean controls sit beside their label on one row instead of
  // stacked like other input types — stacked left them looking disconnected.
  if (type === "checkbox" || type === "boolean") {
    const isCheckbox = type === "checkbox";
    const control = renderControl(type, field, onChange);
    const labelNode = (
      <Field.Label className={isCheckbox ? "flex-1" : "w-auto max-w-[80%]"}>
        {label}
      </Field.Label>
    );

    return (
      <Field required={field.required}>
        <View className="flex-row items-center gap-2.5">
          {isCheckbox ? (
            <>
              {control}
              {labelNode}
            </>
          ) : (
            <>
              {labelNode}
              {control}
            </>
          )}
        </View>
        {field.description ? (
          <Field.Description>{field.description}</Field.Description>
        ) : null}
        <Field.Error errors={field.errors} />
      </Field>
    );
  }

  return (
    <Field required={field.required}>
      <Field.Label>{label}</Field.Label>
      {renderControl(type, field, onChange)}
      {field.description ? (
        <Field.Description>{field.description}</Field.Description>
      ) : null}
      <Field.Error errors={field.errors} />
    </Field>
  );
}

function FieldList({
  fields,
  onFieldChange,
}: {
  fields: ResolvedField[];
  onFieldChange: (key: string, value: unknown) => void;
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

  return (
    <View className="flex-row flex-wrap" style={{ gap: 12 }}>
      {sorted.map((field) => (
        <View
          key={field.key}
          style={{ width: field.half && md ? "48%" : "100%" }}
        >
          <FieldRenderer
            field={field}
            onChange={(v) => onFieldChange(field.key, v)}
          />
        </View>
      ))}
    </View>
  );
}

// ─── Fields mode ──────────────────────────────────────────────────────────

function FieldsDynamicForm({
  fields,
  values,
  onChange,
}: DynamicFormFieldsProps) {
  const withValues = useMemo(
    () => fields.map((f) => ({ ...f, value: values[f.key] })),
    [fields, values],
  );
  return <FieldList fields={withValues} onFieldChange={onChange} />;
}

// ─── Model mode ───────────────────────────────────────────────────────────

function ModelDynamicForm<T extends object>({
  model,
  config,
  onChange,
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

  return <FieldList fields={fields} onFieldChange={handleFieldChange} />;
}

// ─── Dispatcher ───────────────────────────────────────────────────────────

function DynamicFormInner<T extends object>(
  props: DynamicFormProps<T>,
  ref: Ref<DynamicFormHandle<T>>,
) {
  if ("model" in props) {
    return (
      <ModelDynamicForm
        model={props.model}
        config={props.config}
        onChange={props.onChange}
        formRef={ref}
      />
    );
  }
  return (
    <FieldsDynamicForm
      fields={props.fields}
      values={props.values}
      onChange={props.onChange}
    />
  );
}

export const DynamicForm = React.forwardRef(DynamicFormInner) as <
  T extends object = Record<string, unknown>,
>(
  props: DynamicFormProps<T> & { ref?: Ref<DynamicFormHandle<T>> },
) => React.ReactElement;
