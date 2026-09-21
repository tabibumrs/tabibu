import React from "react";
import { type ViewProps } from "react-native";
import {
  ToggleButtonGroup,
  ToggleButton,
  type ToggleButtonSize,
  type ToggleButtonVariant,
} from "@/components/ui/toggle-button";

/**
 * Single-select segmented control — a thin wrapper over PanelUI's
 * ToggleButtonGroup (which is multi-select-shaped: value/onValueChange are
 * arrays even in `selectionMode="single"`), exposing the plain string
 * value/onValueChange shape every call site here actually wants.
 */
export interface ToggleGroupProps extends Omit<ViewProps, "children"> {
  className?: string;
  value: string;
  onValueChange: (value: string) => void;
  variant?: ToggleButtonVariant;
  size?: ToggleButtonSize;
  children: React.ReactNode;
}

export function ToggleGroup({
  value,
  onValueChange,
  variant,
  size,
  children,
  ...props
}: ToggleGroupProps) {
  return (
    <ToggleButtonGroup
      selectionMode="single"
      value={value ? [value] : []}
      onValueChange={(next) => onValueChange(next[0] ?? "")}
      variant={variant}
      size={size}
      {...props}
    >
      {children}
    </ToggleButtonGroup>
  );
}

export interface ToggleGroupItemProps {
  className?: string;
  value: string;
  variant?: ToggleButtonVariant;
  size?: ToggleButtonSize;
  children: React.ReactNode;
}

export function ToggleGroupItem({
  value,
  children,
  ...props
}: ToggleGroupItemProps) {
  return (
    <ToggleButton id={value} {...props}>
      {children}
    </ToggleButton>
  );
}
