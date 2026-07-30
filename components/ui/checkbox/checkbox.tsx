import React from "react";
import { Pressable, View, useColorScheme } from "react-native";
import * as CheckboxPrimitive from "@rn-primitives/checkbox";
import { cn } from "@/lib/utils";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";

export interface CheckboxProps extends React.ComponentPropsWithoutRef<
  typeof Pressable
> {
  className?: string;
  checked?: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export function Checkbox({
  checked = false,
  onCheckedChange,
  className,
  disabled = false,
  ...props
}: CheckboxProps) {
  const dark = useColorScheme() === "dark";
  const foreground = useThemeColor("foreground");
  return (
    <CheckboxPrimitive.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      asChild
    >
      <Pressable
        className="min-h-12 min-w-12 items-center justify-center"
        accessible={true}
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled: !!disabled }}
        onPress={() => !disabled && onCheckedChange?.(!checked)}
        {...props}
      >
        <View
          className={cn(
            "h-5 w-5 items-center justify-center rounded border",
            checked
              ? "border-primary bg-primary"
              : "border-input bg-background",
            disabled && "opacity-50",
            className,
          )}
        >
          <CheckboxPrimitive.Indicator>
            <IconSymbol name="checkmark" size={14} color={foreground} />
          </CheckboxPrimitive.Indicator>
        </View>
      </Pressable>
    </CheckboxPrimitive.Root>
  );
}
