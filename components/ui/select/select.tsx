import {
  Select as PanelSelect,
  type SelectPresentation,
} from "./panelui-select";

/**
 * Thin wrapper preserving the app's existing `options`-array API over
 * PanelUI's children-based `<Select><Select.Item/></Select>` compound, since
 * every call site here builds its options as data, not hand-written JSX rows.
 *
 * `presentation`/`native` are forwarded, not defaulted. DynamicForm passes
 * `sheet` when the Select sits inside another sheet (a nested TrueSheet
 * rather than a portal measured in the wrong native window) and `overlay`
 * otherwise. `native` (the iOS platform picker via `@expo/ui`) was tried and
 * reverted — its styling doesn't match this app's design — but is left on
 * `SelectProps` for a call site to opt in later.
 */
export interface SelectOption {
  label: string;
  value: string;
}

export interface SelectProps {
  /** Styles the trigger field itself (border, background, sizing) — mapped
   * to PanelUI's `triggerClassName`, since its own `className` only reaches
   * the layout wrapper around the trigger, not the field. */
  className?: string;
  /** Styles the options surface — mapped to PanelUI's `listClassName`. */
  contentClassName?: string;
  placeholder?: string;
  disabled?: boolean;
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** The platform's own picker, via the optional `@expo/ui`. Set per call
   * site — typically `Platform.OS === "ios"`. */
  native?: boolean;
  /** `sheet` | `inline` | `overlay`. */
  presentation?: SelectPresentation;
  glass?: boolean;
  interactive?: boolean;
  radius?: number;
}

export function Select({
  className,
  contentClassName,
  placeholder,
  disabled,
  options,
  value,
  onValueChange,
  searchable,
  searchPlaceholder,
  native,
  presentation,
  glass,
  interactive,
  radius,
}: SelectProps) {
  return (
    <PanelSelect
      value={value}
      onValueChange={onValueChange ?? (() => {})}
      placeholder={placeholder}
      disabled={disabled}
      triggerClassName={className}
      listClassName={contentClassName}
      searchable={searchable}
      searchPlaceholder={searchPlaceholder}
      native={native}
      presentation={presentation}
      glass={glass}
      interactive={interactive}
      radius={radius}
    >
      {options.map((o) => (
        <PanelSelect.Item key={o.value} value={o.value} label={o.label} />
      ))}
    </PanelSelect>
  );
}
