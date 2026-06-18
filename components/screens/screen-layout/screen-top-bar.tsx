import { useState } from "react";
import { View, TextInput, Pressable, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol/icon-symbol";
import { Button } from "@/components/ui/button/button";
import { useThemeColor } from "@/hooks/use-theme-color";
import { Select } from "@/components/ui/select";
import type { SelectOption } from "@/components/ui/select";
import type { ScreenActionConfig, TopBarRightSlot } from "./types";

export const TOP_BAR_H = 56;

interface ScreenTopBarProps {
  title: string;
  action?: ScreenActionConfig;
  topBarRight?: TopBarRightSlot;
  /** Called on every keystroke in the search input; updates the ScreenLayout context. */
  onSearchChange?: (q: string) => void;
  /** Called on every selection change in the select chip; updates the ScreenLayout context. */
  onSelectChange?: (value: string) => void;
}

function CalendarChip() {
  const textColor = useThemeColor({}, "text");
  const today = new Date();
  const label = today.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return (
    <View style={styles.calendarChip}>
      <IconSymbol name="calendar" size={16} color={textColor} />
      <ThemedText type="default" style={styles.calendarText}>
        {label}
      </ThemedText>
    </View>
  );
}

const NO_OPTIONS: SelectOption[] = [
  { label: "No options available", value: "" },
];

function SelectChip({
  options,
  onSelect,
  onSelectChange,
}: {
  options?: SelectOption[];
  onSelect?: (value: string) => void;
  onSelectChange?: (value: string) => void;
}) {
  const resolved = options && options.length > 0 ? options : NO_OPTIONS;
  const [value, setValue] = useState(resolved[0].value);

  function handleChange(next: string) {
    setValue(next);
    onSelect?.(next);
    onSelectChange?.(next);
  }

  return (
    <Select
      options={resolved}
      value={value}
      onValueChange={handleChange}
      className="min-w-30 max-w-40 h-9"
    />
  );
}

function SearchInput({
  placeholder,
  onSearch,
  onSearchChange,
}: {
  placeholder?: string;
  onSearch?: (q: string) => void;
  onSearchChange?: (q: string) => void;
}) {
  const textColor = useThemeColor({}, "text");
  const borderColor = useThemeColor({}, "border" as any);
  return (
    <View
      style={[styles.searchPill, { borderColor: borderColor ?? "#e5e7eb" }]}
    >
      <IconSymbol name="magnifyingglass" size={14} color="#9ca3af" />
      <TextInput
        style={[styles.searchInput, { color: textColor }]}
        placeholder={placeholder ?? "Search…"}
        placeholderTextColor="#9ca3af"
        onChangeText={(q) => {
          onSearch?.(q);
          onSearchChange?.(q);
        }}
        returnKeyType="search"
      />
    </View>
  );
}

export function ScreenTopBar({
  title,
  action,
  topBarRight,
  onSearchChange,
  onSelectChange,
}: ScreenTopBarProps) {
  const [starred, setStarred] = useState(false);
  const textColor = useThemeColor({}, "text");

  return (
    <View style={styles.bar}>
      <View style={styles.left}>
        <ThemedText
          type="defaultSemiBold"
          style={styles.title}
          numberOfLines={1}
        >
          {title}
        </ThemedText>
        <Pressable onPress={() => setStarred((v) => !v)} hitSlop={8}>
          <IconSymbol
            name={starred ? "star.fill" : "star"}
            size={18}
            color={starred ? "#f59e0b" : textColor}
          />
        </Pressable>
      </View>

      <View style={styles.right}>
        {action ? (
          <Button size="sm" onPress={action.onPress}>
            {action.label}
          </Button>
        ) : null}

        {topBarRight?.type === "calendar" ? (
          <CalendarChip />
        ) : topBarRight?.type === "search" ? (
          <SearchInput
            placeholder={topBarRight.placeholder}
            onSearch={topBarRight.onSearch}
            onSearchChange={onSearchChange}
          />
        ) : topBarRight?.type === "both" ? (
          <>
            <CalendarChip />
            <SearchInput
              placeholder={topBarRight.placeholder}
              onSearch={topBarRight.onSearch}
              onSearchChange={onSearchChange}
            />
          </>
        ) : topBarRight?.type === "select" ? (
          <SelectChip
            options={topBarRight.options}
            onSelect={topBarRight.onSelect}
            onSelectChange={onSelectChange}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: TOP_BAR_H,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    gap: 12,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 18,
    flexShrink: 1,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  calendarChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.08)",
  },
  calendarText: {
    fontSize: 12,
    fontWeight: "500",
  },
  searchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    minWidth: 120,
    maxWidth: 200,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
    margin: 0,
  },
});
