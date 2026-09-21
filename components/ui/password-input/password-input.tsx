import React, { useState } from "react";
import { View, Pressable, Text } from "react-native";
import { cn } from "@/lib/utils";
import { Input, type InputProps } from "@/components/ui/input";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";

export interface PasswordInputProps
  extends Omit<InputProps, "secureTextEntry" | "endContent"> {
  showStrength?: boolean;
}

function getStrength(value: string): number {
  let score = 0;
  if (value.length >= 8) score++;
  if (/[A-Z]/.test(value)) score++;
  if (/[0-9]/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  return score;
}

const strengthColors = [
  "bg-destructive",
  "bg-orange-500",
  "bg-yellow-500",
  "bg-green-500",
];
const strengthLabels = ["Weak", "Fair", "Good", "Strong"];

export const PasswordInput = React.forwardRef<
  React.ElementRef<typeof Input>,
  PasswordInputProps
>(function PasswordInput(
  { showStrength, value, onChangeText, ...props },
  ref,
) {
  const [visible, setVisible] = useState(false);
  // Controlled when the caller passes `value` (e.g. clearing the field when
  // navigating back a step); falls back to internal state when uncontrolled.
  const [internalValue, setInternalValue] = useState("");
  const currentValue = value ?? internalValue;
  const strength = getStrength(currentValue);

  return (
    <View className="gap-2">
      <Input
        ref={ref}
        secureTextEntry={!visible}
        value={currentValue}
        onChangeText={(text) => {
          setInternalValue(text);
          onChangeText?.(text);
        }}
        accessibilityLabel="Password"
        endContent={
          <Pressable
            onPress={() => setVisible(!visible)}
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
          >
            {visible ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
          </Pressable>
        }
        {...props}
      />
      {showStrength && currentValue.length > 0 && (
        <View className="flex-row items-center gap-2">
          <View className="flex-1 flex-row gap-1">
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                className={cn(
                  "flex-1 h-1 rounded-full",
                  i < strength ? strengthColors[strength - 1] : "bg-muted",
                )}
              />
            ))}
          </View>
          <Text className="text-xs text-muted-foreground">
            {strengthLabels[strength - 1] ?? ""}
          </Text>
        </View>
      )}
    </View>
  );
});
