import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  type TextInputProps,
} from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { cn } from "@/lib/utils";

/**
 * Input — the shared single-line text field primitive (design.md §6/§10).
 *
 * Matches the field styling used inside DynamicForm (rounded-xl border bg-card)
 * but is reusable on its own for auth, search, and any standalone field. Label
 * uses the overline style (§3); focus switches the border to the primary ring
 * (§2). Pass `secureTextEntry` to get a built-in show/hide toggle.
 */
export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  required?: boolean;
  /** SF Symbol name rendered on the left (mapped in icon-symbol). */
  leftIcon?: string;
  /** Monospace value — for IDs, codes, usernames (§3). */
  mono?: boolean;
  containerClassName?: string;
}

const MUTED = "#9ca3af";
const PRIMARY = "#7C3AED";

export function Input({
  label,
  error,
  required,
  leftIcon,
  mono,
  containerClassName,
  secureTextEntry,
  className,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secureTextEntry);
  const isPassword = !!secureTextEntry;
  const iconColor = error ? "#DC2626" : focused ? PRIMARY : MUTED;

  return (
    <View className="gap-1.5">
      {label ? (
        <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
          {required ? <Text className="text-danger"> *</Text> : null}
        </Text>
      ) : null}

      <View
        className={cn(
          "flex-row items-center rounded-xl border bg-card px-3.5",
          focused ? "border-primary" : "border-border",
          error ? "border-danger" : undefined,
          containerClassName,
        )}
      >
        {leftIcon ? (
          <IconSymbol name={leftIcon as never} size={18} color={iconColor} style={{ marginRight: 8 }} />
        ) : null}

        <TextInput
          className={cn("flex-1 py-3 text-base text-foreground", mono && "font-mono", className)}
          placeholderTextColor={MUTED}
          secureTextEntry={isPassword && hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />

        {isPassword ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            className="pl-2 active:opacity-60"
          >
            <IconSymbol name={hidden ? "eye.fill" : "eye.slash"} size={18} color={MUTED} />
          </Pressable>
        ) : null}
      </View>

      {error ? <Text className="text-xs text-danger">{error}</Text> : null}
    </View>
  );
}
