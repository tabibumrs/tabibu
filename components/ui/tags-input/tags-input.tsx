import React, { useCallback } from "react";
import { View, TextInput } from "react-native";
import { Chip } from "@/components/ui/chip";
import { Select, type SelectOption } from "@/components/ui/select";
import { TagInput, type TagInputProps } from "@/components/ui/tag-input";

/**
 * Wraps `TagInput`, adding an `options` mode it has no equivalent for:
 * picking from a finite pool via `Select` instead of free text. Free-text
 * mode delegates entirely to `TagInput`; options mode is hand-composed,
 * reusing `Chip` for the same tag look.
 */
export interface TagsInputProps
  extends Omit<TagInputProps, "value" | "onValueChange" | "renderTag"> {
  value: string[];
  onValueChange: (tags: string[]) => void;
  /**
   * Restricts entries to this pool via `Select` instead of free text. Chips
   * look up their label here since `value` stores the option's raw `value`
   * (e.g. an id), not its display label.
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
    value,
    onValueChange,
    options,
    searchable,
    disabled,
    max,
    ...props
  },
  ref,
) {
  const removeTag = useCallback(
    (index: number) => {
      onValueChange(value.filter((_, i) => i !== index));
    },
    [value, onValueChange],
  );

  const addOption = useCallback(
    (val: string) => {
      if (!value.includes(val)) onValueChange([...value, val]);
    },
    [value, onValueChange],
  );

  if (!options) {
    return (
      <TagInput
        ref={ref}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        max={max}
        {...props}
      />
    );
  }

  const atMax = max != null && value.length >= max;
  const availableOptions = options.filter((o) => !value.includes(o.value));

  return (
    <View className="gap-1.5 rounded-md border border-input bg-background px-3 py-2">
      {value.length > 0 ? (
        <View className="flex-row flex-wrap gap-1.5">
          {value.map((tag, i) => (
            <Chip
              key={`${tag}-${i}`}
              onClose={disabled ? undefined : () => removeTag(i)}
            >
              {options.find((o) => o.value === tag)?.label ?? tag}
            </Chip>
          ))}
        </View>
      ) : null}
      {disabled || atMax ? null : (
        <Select
          options={availableOptions}
          onValueChange={addOption}
          placeholder={props.placeholder}
          searchable={searchable}
          className="h-9 min-h-0 rounded-none border-0 bg-transparent px-0 py-0"
          presentation="overlay"
        />
      )}
    </View>
  );
});
