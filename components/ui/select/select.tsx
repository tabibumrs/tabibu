import React from "react";
import { Select as PanelSelect, type SelectPresentation } from "./panelui-select";

/**
 * Thin wrapper preserving the app's existing `options`-array API over
 * PanelUI's children-based `<Select><Select.Item/></Select>` compound, since
 * every call site here builds its options as data, not hand-written JSX rows.
 *
 * `presentation`/`native` are forwarded, not defaulted: every call site uses
 * `presentation="overlay"` (never `sheet`, PanelUI's default) since a Select
 * can itself sit inside another sheet, and stacking sheet-on-sheet reads
 * badly. `native` (the iOS platform picker via `@expo/ui`) was tried and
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
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** The platform's own picker, via the optional `@expo/ui`. Set per call
   * site — typically `Platform.OS === "ios"`. */
  native?: boolean;
  /** `sheet` | `inline` | `overlay`. Set per call site — typically `overlay`
   * outside of `native`, never `sheet` (see this file's own doc comment). */
  presentation?: SelectPresentation;
}

export function Select({
  className,
  contentClassName,
  placeholder,
  options,
  value,
  onValueChange,
  searchable,
  searchPlaceholder,
  native,
  presentation,
}: SelectProps) {
  return (
    <PanelSelect
      value={value}
      onValueChange={onValueChange ?? (() => {})}
      placeholder={placeholder}
      triggerClassName={className}
      listClassName={contentClassName}
      searchable={searchable}
      searchPlaceholder={searchPlaceholder}
      native={native}
      presentation={presentation}
    >
      {options.map((o) => (
        <PanelSelect.Item key={o.value} value={o.value} label={o.label} />
      ))}
    </PanelSelect>
  );
}
