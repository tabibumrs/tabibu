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
import {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PasswordInput } from "@/components/ui/password-input";
import { PhoneInput } from "@/components/ui/phone-input";
import { MaskedInput } from "@/components/ui/masked-input";
import { InputOTP } from "@/components/ui/input-otp";
import { NumberInput } from "@/components/ui/number-input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, type SelectOption } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TagsInput } from "@/components/ui/tags-input";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { IconSymbol } from "@/components/ui/icon-symbol";

/**
 * DynamicForm — one config-driven form engine (design.md §6). Two ways to
 * get a field list, one rendering pipeline for both:
 *  - `fields`/`values`/`onChange` — for forms whose field list is only known
 *    at runtime (e.g. vitals, discovered from GET /concepts/sets/.../members
 *    — genuinely not derivable from a static TS type).
 *  - `model`/`config`/`onChange` — for forms that map 1:1 to a real backend
 *    request interface. Field types are *inferred* from the model's own
 *    values (`typeof`/`instanceof`), with `config` overriding/refining
 *    per-key where inference isn't enough (e.g. a phone number is a
 *    `string` but should render PhoneInput, not a plain Input).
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
  /**
   * Sort position among sibling fields — lower first. A field that omits
   * this defaults to its own natural position among its (visible)
   * siblings, so an explicit order only needs to be set on the fields that
   * should move — e.g. a small number to pull one near the top, or a
   * deliberately large one (bigger than the sibling count) to push it to
   * the very bottom.
   */
  order?: number;
  disabled?: boolean;
  /** select | radio-group | toggle-group | tags (restricts tags to this finite pool instead of free text — see TagsInput's own `options` prop). */
  options?: SelectOption[];
  /**
   * select | radio-group | toggle-group only. Once `options` has loaded, if
   * the field's value is still blank, auto-selects the first option whose
   * `label` or `value` case-insensitively contains this string — e.g.
   * `defaultMatch: "outpatient"` picks whichever visit type is named
   * "Outpatient" without the backend's id being known at render time. Fires
   * exactly once per field instance (a user who explicitly clears the field
   * back to blank afterward is never fought). No match (or no `options`
   * yet) leaves the field blank, same as not setting this at all.
   */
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
  | DynamicFormFieldsProps
  | DynamicFormModelProps<T>;

// ─── Type inference ──────────────────────────────────────────────────────

/**
 * `undefined`/`null` can't be inferred from — falls back to "text" rather
 * than throwing. Most relevant for optional `Date` fields (e.g. an unset
 * `birthdate`): give those an explicit `type: "date"` override rather than
 * relying on inference, since there's nothing to introspect. Same for an
 * array that starts empty — give it an explicit `"tags"`/`"list"` override.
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
 * For a `"list"` field's current items: true if some item has a value (per
 * `hasAnyValue`) in one of its *visible* fields but is missing one of its
 * `itemConfig`-declared `required` fields — i.e. the list itself can stay
 * entirely optional (zero items, or every item left blank), but a row the
 * user actually started filling in can't be left half-done. Only fields
 * without `hidden: true` count toward "touched"/"required", so bookkeeping
 * fields (ids, saved-snapshot fields, a `preferred` flag defaulted to
 * `true` on a pre-seeded row, etc.) never falsely mark an untouched row as
 * started. Screens using a repeatable list (see register.tsx's identifiers/
 * next-of-kin sections) call this before advancing past that step, instead
 * of hand-rolling the same "touched" logic per screen.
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
  // Letters (incl. common Latin-1/Latin Extended-A accents), spaces,
  // apostrophes (straight or curly), periods, and hyphens — covers typical
  // given/family names (including initials like "J.") without allowing
  // digits or other special characters.
  name: /^[A-Za-zÀ-ÖØ-öø-ÿ'’.\- ]+$/,
};

const PARSER_MESSAGES: Record<Exclude<FieldParserType, "other">, string> = {
  email: "Enter a valid email address.",
  phone: "Enter a valid phone number.",
  name: "Only letters, spaces, apostrophes, periods, and hyphens are allowed.",
};

/**
 * Runs each field's configured `parser` (see `FieldOverride`'s `parser`/
 * `pattern`/`parserMessage`) against its current value in `model`,
 * returning one error message per field that fails. Blank values are never
 * flagged — this validates *format*, not *presence*; pair with a
 * `required` check (or `hasIncompleteListItem` for a list) for that.
 * Screens call this before advancing, same as `hasIncompleteListItem`, and
 * fold the messages into whatever error display they already have (an
 * aggregate banner, or per-field via each config entry's own `errors`).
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
      return <InputOTP value={strValue} onValueChange={onChange} />;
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
          value={typeof field.value === "string" ? field.value : undefined}
          onValueChange={onChange}
          placeholder={field.placeholder}
          searchable={field.searchable}
          className="h-12 rounded-2xl border-continuous"
        />
      );
    case "radio-group":
      return (
        <RadioGroup value={strValue} onValueChange={onChange}>
          {(field.options ?? []).map((o) => (
            <RadioGroupItem key={o.value} value={o.value} label={o.label} />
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
          leadingIcon={
            field.prefix ? (
              <Text className="text-sm text-muted-foreground">
                {field.prefix}
              </Text>
            ) : undefined
          }
          trailingIcon={
            field.unit ? (
              <Text className="text-sm text-muted-foreground">
                {field.unit}
              </Text>
            ) : undefined
          }
        />
      );
  }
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
        <FieldLabel>{label}</FieldLabel>
        {form}
      </View>
    );
  }

  if ((field.nestedDisplay ?? "accordion") === "toggle") {
    return (
      <View className="gap-2">
        <FieldLabel>{label}</FieldLabel>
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
    <Accordion type="single" defaultValue={expanded ? field.key : undefined}>
      <AccordionItem
        value={field.key}
        trigger={
          <Text className="flex-1 text-sm font-medium text-foreground">
            {label}
          </Text>
        }
      >
        {form}
      </AccordionItem>
    </Accordion>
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
      <FieldLabel>{label}</FieldLabel>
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

  // Auto-selects a default option once `options` has loaded, for the
  // single-value option types, if the field is still blank — see
  // FieldOverride.defaultMatch's own doc comment. Guarded by a ref (not a
  // dependency-array skip) so it fires at most once per mounted field
  // instance and never re-fights a user who deliberately clears the field
  // back to blank afterward.
  const appliedDefaultRef = useRef(false);
  useEffect(() => {
    if (appliedDefaultRef.current) return;
    if (
      !field.defaultMatch ||
      field.value ||
      !field.options?.length ||
      (type !== "select" &&
        type !== "radio-group" &&
        type !== "toggle-group")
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

  // Checkbox/boolean fields read better with the control immediately beside
  // its own label on one row, not stacked label-above-control like every
  // other input type — the default vertical Field layout left the checkbox
  // looking disconnected from its label.
  if (type === "checkbox" || type === "boolean") {
    return (
      <Field>
        <View className="flex-row items-center gap-2.5">
          {renderControl(type, field, onChange)}
          <FieldLabel className="flex-1">
            {label}
            {field.required ? <Text className="text-danger"> *</Text> : null}
          </FieldLabel>
        </View>
        {field.description ? (
          <FieldDescription>{field.description}</FieldDescription>
        ) : null}
        <FieldError errors={field.errors} />
      </Field>
    );
  }

  return (
    <Field>
      <FieldLabel>
        {label}
        {field.required ? <Text className="text-danger"> *</Text> : null}
      </FieldLabel>
      {renderControl(type, field, onChange)}
      {field.description ? (
        <FieldDescription>{field.description}</FieldDescription>
      ) : null}
      <FieldError errors={field.errors} />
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
    // A field with no explicit `order` defaults to its own natural
    // position among its (visible) siblings — not a fixed magic number —
    // so an explicit order set on just one field resolves relative to
    // everyone else's natural position: a small number pulls it toward the
    // top, a number past the sibling count pushes it to the bottom.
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
