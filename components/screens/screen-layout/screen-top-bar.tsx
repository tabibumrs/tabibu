import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Platform,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { IconSymbol } from "@/components/ui/icon-symbol/icon-symbol";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { Button } from "@/components/ui/button/button";
import { Select } from "@/components/ui/select";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { SelectOption } from "@/components/ui/select";
import type {
  ScreenActionConfig,
  TopBarRightSlot,
} from "@/types/screen-layout";

// Taller bar to fit a title + subtitle stack (design.md §3).
export const TOP_BAR_H = 78;

interface ScreenTopBarProps {
  title: string;
  subtitle?: string;
  action?: ScreenActionConfig;
  /** Resolved SF Symbol for the action's leading icon. */
  actionIcon?: string;
  topBarRight?: TopBarRightSlot;
  /** Called on every keystroke in the search input; updates the ScreenLayout context. */
  onSearchChange?: (q: string) => void;
  /** Called on every selection change in the select chip; updates the ScreenLayout context. */
  onSelectChange?: (value: string) => void;
  /** When true, renders a blur-pill back button on the left instead of the title. */
  showBack?: boolean;
  /** Label for the back button. @default "Back" */
  backLabel?: string;
}

function CalendarChip() {
  const label = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return (
    <View className="h-10 flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3.5">
      <IconSymbol name="calendar" size={15} color="#71717a" />
      <Text className="text-sm font-medium text-foreground">{label}</Text>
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
      className="h-10 min-w-30 max-w-40 rounded-full"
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
  return (
    <View className="h-10 min-w-40 max-w-64 flex-1 flex-row items-center gap-2 rounded-full border border-border bg-card px-3.5">
      <IconSymbol name="magnifyingglass" size={15} color="#9ca3af" />
      <TextInput
        className="flex-1 text-sm text-foreground"
        style={styles.searchInput}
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
  subtitle,
  action,
  actionIcon,
  topBarRight,
  onSearchChange,
  onSelectChange,
  showBack,
  backLabel,
}: ScreenTopBarProps) {
  const router = useRouter();
  const primaryColor = useThemeColor("primary");

  return (
    <View style={styles.bar}>
      {showBack ? (
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <View style={styles.backButtonContainer} className="rounded-full p-3">
            <AdaptiveView
              style={StyleSheet.absoluteFillObject}
              blurIntensity={60}
              activate={Platform.OS !== "android"}
              className="bg-card"
            />
            <IconSymbol name="chevron.left" size={18} color={primaryColor} />
          </View>
          <Text style={[styles.backLabel, { color: primaryColor }]}>
            {backLabel ?? "Back"}
          </Text>
        </Pressable>
      ) : (
        <View style={styles.left}>
          <Text
            className="text-2xl font-bold text-foreground"
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              className="mt-0.5 text-sm text-muted-foreground"
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      )}

      <View style={styles.right}>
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

        {action ? (
          <Button
            size="md"
            onPress={action.onPress}
            className="h-10 rounded-full px-5"
            icon={
              actionIcon ? (
                <IconSymbol
                  name={actionIcon as any}
                  size={16}
                  color="#ffffff"
                />
              ) : undefined
            }
          >
            {action.label}
          </Button>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: TOP_BAR_H,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  left: { flex: 1, minWidth: 0, justifyContent: "center" },
  right: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 0 },
  searchInput: { padding: 0, margin: 0 },
  backButtonContainer: {
    position: "relative",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  backButton: {
    gap: 4,
    flexDirection: "row",
    alignItems: "center",
  },
  backLabel: { fontSize: 16, fontWeight: "500" },
});
