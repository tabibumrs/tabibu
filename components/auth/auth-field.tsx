import React, { type ReactNode } from "react";
import { Text, View } from "react-native";

/**
 * Label + control + hint, the one field layout both auth screens use —
 * sentence-case label above a filled, rounded input (the auth references'
 * "First Name / eg. John" fields).
 */
export function AuthField({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={className ?? "gap-2"}>
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      {children}
      {hint ? (
        <Text className="text-sm text-muted-foreground">{hint}</Text>
      ) : null}
    </View>
  );
}

/** Input props shared by every auth field: filled, tall, rounded. */
export const AUTH_INPUT = {
  variant: "filled",
  size: "lg",
  className: "rounded-2xl border-continuous",
} as const;
