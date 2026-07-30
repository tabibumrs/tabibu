import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  useColorScheme,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
  type TextInputProps,
} from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";

// Column layout, not flex-wrap — wrapping grows the box unboundedly with
// many tags (pushes the rest of the form down) and gives no way to scroll
// back through earlier ones. A single horizontally-scrollable tag row above
// a fixed-height input row keeps the component's own height predictable.
const tagsVariants = cva("gap-1.5 rounded-md border", {
  variants: {
    variant: {
      default: "border-input bg-background",
      ghost: "border-transparent bg-transparent",
    },
    size: {
      sm: "px-2 py-1.5",
      md: "px-3 py-2",
      lg: "px-4 py-2.5",
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

export interface TagsInputProps
  extends
    Omit<
      React.ComponentPropsWithoutRef<typeof TextInput>,
      "value" | "onChangeText"
    >,
    VariantProps<typeof tagsVariants> {
  className?: string;
  value: string[];
  onValueChange: (tags: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  maxTags?: number;
  keyboardType?: TextInputProps["keyboardType"];
  /**
   * Restricts entries to a finite pool instead of free text — renders a
   * `Select` (offering only not-yet-picked options) in place of the
   * `TextInput` row. Chips still render/remove exactly the same way; each
   * chip looks its label up from here since `value` stores the option's
   * own `value` (e.g. a stringified id), not its display label. Comma/
   * backspace-to-remove text affordances only apply in free-text mode —
   * picking from the Select always commits immediately, one at a time.
   */
  options?: SelectOption[];
  /** Only meaningful with `options` — forwarded to the underlying Select. */
  searchable?: boolean;
}

export const TagsInput = React.forwardRef<
  React.ElementRef<typeof TextInput>,
  TagsInputProps
>(function TagsInput(
  {
    variant,
    size,
    className,
    value,
    onValueChange,
    placeholder = "Add…",
    disabled = false,
    maxTags,
    keyboardType,
    options,
    searchable,
    ...props
  },
  ref,
) {
  const [text, setText] = useState("");
  const dark = useColorScheme() === "dark";
  const atMax = maxTags != null && value.length >= maxTags;
  // Already-picked options drop out of the pool — a Select-mode tag is
  // one-shot (pick once, it moves into the chip row), not re-selectable.
  const availableOptions = options?.filter((o) => !value.includes(o.value));

  const addTag = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed || value.includes(trimmed)) return;
      if (maxTags != null && value.length >= maxTags) return;
      onValueChange([...value, trimmed]);
    },
    [value, onValueChange, maxTags],
  );

  const removeTag = useCallback(
    (index: number) => {
      onValueChange(value.filter((_, i) => i !== index));
    },
    [value, onValueChange],
  );

  const handleChangeText = useCallback(
    (next: string) => {
      // Comma commits whatever precedes it as a tag — common tags-input
      // affordance — and keeps typing after the comma in the live input.
      if (next.includes(",")) {
        const parts = next.split(",");
        const remainder = parts.pop() ?? "";
        parts.forEach(addTag);
        setText(remainder);
        return;
      }
      setText(next);
    },
    [addTag],
  );

  const handleKeyPress = useCallback(
    (e: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
      if (
        e.nativeEvent.key === "Backspace" &&
        text === "" &&
        value.length > 0
      ) {
        removeTag(value.length - 1);
      }
    },
    [text, value.length, removeTag],
  );

  const handleSubmit = useCallback(() => {
    addTag(text);
    setText("");
  }, [addTag, text]);

  return (
    <View className={cn(tagsVariants({ variant, size }), className)}>
      {value.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          className="mb-1.5"
        >
          <View className="flex-row items-center gap-1.5">
            {value.map((tag, i) => (
              <View
                key={`${tag}-${i}`}
                className="flex-row items-center gap-1 rounded-full bg-accent pl-2.5 pr-1.5 py-1"
              >
                <Text
                  className="text-sm text-accent-foreground"
                  numberOfLines={1}
                >
                  {options?.find((o) => o.value === tag)?.label ?? tag}
                </Text>
                {disabled ? null : (
                  <Pressable
                    onPress={() => removeTag(i)}
                    hitSlop={8}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${tag}`}
                    className="items-center justify-center h-4 w-4"
                  >
                    <IconSymbol
                      name="xmark"
                      size={11}
                      color={dark ? "#fafafa" : "#18181b"}
                    />
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        </ScrollView>
      ) : null}
      {disabled || atMax ? null : options ? (
        <Select
          options={availableOptions ?? []}
          onValueChange={addTag}
          placeholder={placeholder}
          searchable={searchable}
          className="h-9 min-h-0 rounded-none border-0 bg-transparent px-0 active:bg-transparent"
        />
      ) : (
        <Input
          ref={ref}
          variant="ghost"
          className="min-h-0 p-0 text-base"
          placeholder={placeholder}
          keyboardType={keyboardType}
          value={text}
          onChangeText={handleChangeText}
          onKeyPress={handleKeyPress}
          onSubmitEditing={handleSubmit}
          returnKeyType="done"
          accessibilityLabel="Add tag"
          {...props}
        />
      )}
    </View>
  );
});
