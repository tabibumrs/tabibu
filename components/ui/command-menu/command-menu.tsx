import React, {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Modal,
  SectionList,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  ActivityIndicator,
  Platform,
  useColorScheme,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Grid } from "@/components/ui/grid";
import { Glass } from "@/components/ui/glass";
import { Input } from "@/components/ui/input";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { PILL_MARGIN } from "../floating-tab-bar";

export interface CommandItem {
  id?: number;
  label: string;
  value: string;
  icon?: React.ReactNode;
  shortcut?: string;
  group?: string;
  disabled?: boolean;
  payload?: any;
  onSelect?: () => void;
}

export interface CommandMenuProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CommandItem[];
  placeholder?: string;
  emptyText?: string;
  onSelect?: (value: string, item: CommandItem) => void;
  className?: string;
  /** "list" renders the current row layout; "grid" renders card tiles. @default "list" */
  layout?: "list" | "grid";
  /**
   * Target width for each grid column in pixels. The actual column count is
   * derived from the container width at runtime:
   *   columns = clamp(floor(containerWidth / columnWidth), minColumns, maxColumns)
   * @default 160
   */
  columnWidth?: number;
  /** Minimum number of columns regardless of container width. @default 2 */
  minColumns?: number;
  /** Maximum number of columns before wrapping to the next row. @default 4 */
  maxColumns?: number;
  /**
   * Custom item renderer. Receives the item and an `onSelect` callback that
   * closes the menu — call it from your component's press handler.
   * When omitted the built-in list row or grid card is used.
   */
  renderItem?: (item: CommandItem, onSelect: () => void) => React.ReactElement;
  /**
   * Async search function. When provided, bypasses the in-memory filter;
   * receives the query and an AbortSignal to ignore/throw on. Debounced at
   * `searchDebounceMs`. When the query is empty, `items` is shown as the
   * initial/browse state.
   */
  onSearch?: (query: string, signal: AbortSignal) => Promise<CommandItem[]>;
  /** Debounce delay in ms for `onSearch` calls. @default 300 */
  searchDebounceMs?: number;
}

const isNative = Platform.OS !== "web";
const isIOS = Platform.OS === "ios";

// ── Module-level sub-components ────────────────────────────────────────────
// Defined outside CommandMenu so their type identity is stable — components
// defined inside a render function remount on every render, which would
// dismiss the keyboard on each keystroke.

interface SearchInputRowProps {
  search: string;
  onSearchChange: (v: string) => void;
  placeholder: string;
  dark: boolean;
  onClose: () => void;
}

const SearchInputRow = React.memo(function SearchInputRow({
  search,
  onSearchChange,
  placeholder,
  dark,
  onClose,
}: SearchInputRowProps) {
  const [containerWidth, setContainerWidth] = useState(0);

  return (
    <View
      className="flex-row items-center transparent rounded-2xl justify-between"
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <Glass
        interactive
        radius={28}
        fallbackClassName={
          isNative ? "bg-card border border-border" : "bg-transparent"
        }
        hideBorder={!isNative}
        disabled={!isNative}
        style={{
          height: 56,
          width: containerWidth - (isNative ? 60 : 0),
          alignItems: "center",
        }}
      >
        <Input
          className="text-base text-foreground focus:outline-none"
          placeholder={placeholder}
          placeholderTextColor={dark ? "#a1a1aa" : "#71717a"}
          value={search}
          onChangeText={onSearchChange}
          autoFocus
          returnKeyType="search"
          accessibilityLabel="Command search"
          style={{ height: 56, width: containerWidth - (isNative ? 60 : 0) }}
          variant="ghost"
          startContent={
            <IconSymbol
              name="magnifyingglass"
              size={16}
              color={dark ? "#a1a1aa" : "#71717a"}
            />
          }
          endContent={
            search.length > 0 ? (
              <Pressable onPress={() => onSearchChange("")} hitSlop={8}>
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: dark ? "#52525b" : "#d4d4d8",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      color: dark ? "#a1a1aa" : "#71717a",
                      lineHeight: 14,
                    }}
                  >
                    ✕
                  </Text>
                </View>
              </Pressable>
            ) : undefined
          }
        />
      </Glass>
      {isNative && (
        <Glass
          interactive
          radius={28}
          fallbackClassName="bg-card border border-border"
          style={{
            height: 56,
            width: 56,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <HapticPressable
            onPress={onClose}
            hitSlop={8}
            style={{
              height: 56,
              width: 56,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconSymbol
              name="xmark"
              size={16}
              color={dark ? "#a1a1aa" : "#71717a"}
            />
          </HapticPressable>
        </Glass>
      )}
    </View>
  );
});

interface GroupPillsRowProps {
  groups: string[];
  activeGroup: string | null;
  onGroupChange: (group: string | null) => void;
}

const GroupPillsRow = React.memo(function GroupPillsRow({
  groups,
  activeGroup,
  onGroupChange,
}: GroupPillsRowProps) {
  if (groups.length === 0) return null;
  return (
    <Glass
      interactive
      radius={999}
      className="h-max flex flex-row items-center relative rounded-full p-1"
      hideBorder={!isNative}
      disabled={!isNative}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        style={{
          alignSelf: "flex-start",
          width: "100%",
          flexGrow: 0,
        }}
      >
        <HapticPressable
          onPress={() => onGroupChange(null)}
          className={cn(
            "rounded-full px-4 py-2",
            activeGroup === null && "bg-primary",
          )}
          style={{
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <Text
            className={cn(
              "text-xs font-semibold",
              !activeGroup ? "text-primary-foreground" : "text-foreground",
            )}
          >
            All
          </Text>
        </HapticPressable>
        {groups.map((group) => (
          <HapticPressable
            key={group}
            onPress={() => onGroupChange(activeGroup === group ? null : group)}
            className={cn(
              "rounded-full px-4 py-2",
              activeGroup === group && "bg-primary",
            )}
            style={{ flexDirection: "row", alignItems: "center" }}
          >
            <Text
              className={cn(
                "text-xs font-semibold",
                activeGroup === group
                  ? "text-primary-foreground"
                  : "text-foreground",
              )}
            >
              {group}
            </Text>
          </HapticPressable>
        ))}
      </ScrollView>
    </Glass>
  );
});

const SectionHeaderRow = React.memo(function SectionHeaderRow({
  title,
  showHeader,
}: {
  title: string;
  showHeader: boolean;
}) {
  if (!showHeader || !title) return null;
  return (
    <View className="px-4 pt-3 pb-1.5">
      <Text className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {title}
      </Text>
    </View>
  );
});

const ListItemRow = React.memo(function ListItemRow({
  item,
  onSelect,
}: {
  item: CommandItem;
  onSelect: () => void;
}) {
  return (
    <HapticPressable
      className={cn(
        "flex-row items-center px-4 py-3 gap-3",
        item.disabled && "opacity-40",
      )}
      onPress={onSelect}
      disabled={item.disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: item.disabled }}
    >
      {item.icon && (
        <View style={{ width: 20, alignItems: "center" }}>{item.icon}</View>
      )}
      <Text className="flex-1 text-sm text-foreground">{item.label}</Text>
      {item.shortcut && (
        <View className="flex-row items-center gap-0.5">
          {item.shortcut.split("+").map((key: string, i: number) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <Text className="text-[10px] text-muted-foreground">+</Text>
              )}
              <View className="items-center justify-center rounded border border-border bg-muted px-1.5 min-h-5">
                <Text className="text-[10px] font-mono text-muted-foreground">
                  {key.trim()}
                </Text>
              </View>
            </React.Fragment>
          ))}
        </View>
      )}
    </HapticPressable>
  );
});

const GridItemCard = React.memo(function GridItemCard({
  item,
  onSelect,
  showGroup,
}: {
  item: CommandItem;
  onSelect: () => void;
  showGroup: boolean;
}) {
  return (
    <HapticPressable
      className={cn(
        "bg-card relative rounded-xl p-4 gap-1 border border-border items-center m-2 ",
        item.disabled && "opacity-40",
      )}
      onPress={onSelect}
      disabled={item.disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: item.disabled }}
    >
      {item.icon && <View className="mb-1">{item.icon}</View>}
      <Text className="text-sm font-semibold text-foreground">
        {item.label}
      </Text>
      {showGroup && item.group && (
        <Text className="text-xs text-muted-foreground">{item.group}</Text>
      )}
    </HapticPressable>
  );
});

// ── Main component ─────────────────────────────────────────────────────────

export function CommandMenu({
  open,
  onOpenChange,
  items,
  placeholder = "Search...",
  emptyText = "No results found.",
  onSelect,
  className,
  layout = "list",
  columnWidth = 160,
  minColumns = 2,
  maxColumns = 4,
  renderItem,
  onSearch,
  searchDebounceMs = 300,
}: CommandMenuProps) {
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [resultsWidth, setResultsWidth] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [asyncResults, setAsyncResults] = useState<CommandItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const dark = useColorScheme() === "dark";
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const InsetBottom = !isIOS ? insets.bottom + PILL_MARGIN : insets.bottom;

  // Track the real keyboard height so we can compute available results space
  // correctly in any orientation. iOS fires Will* events so the resize happens
  // before the animation completes; Android uses Did* events.
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) =>
      setKeyboardHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Debounced async search. Fires only when `onSearch` is provided.
  // AbortController cancels the previous in-flight request so stale responses
  // never overwrite a newer query's results. `handleSearchChange` already set
  // `isLoading`/reset the previous results the instant this keystroke landed
  // — this effect's only job is to schedule (and, via its cleanup, re-debounce)
  // the actual fetch, never to set state synchronously itself.
  useEffect(() => {
    if (!onSearch || !search.trim()) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const results = await onSearch(search, controller.signal);
        if (!controller.signal.aborted) {
          setAsyncResults(results);
        }
      } catch {
        if (!abortRef.current?.signal.aborted) {
          setAsyncResults([]);
        }
      } finally {
        if (!abortRef.current?.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, searchDebounceMs);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search, onSearch, searchDebounceMs]);

  // Abort any in-flight request on unmount.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const autoColumns =
    resultsWidth > 0
      ? Math.min(
          maxColumns,
          Math.max(minColumns, Math.floor(resultsWidth / columnWidth)),
        )
      : minColumns;

  const groups = useMemo(() => {
    // In API mode derive groups from the live results so the pills stay in sync
    // with what the API returned. In static mode derive from the full items list
    // so all group pills are always visible regardless of the current query.
    const source = onSearch ? (asyncResults ?? items) : items;
    const seen = new Set<string>();
    for (const item of source) {
      if (item.group) seen.add(item.group);
    }
    return Array.from(seen);
  }, [items, onSearch, asyncResults]);

  const filtered = useMemo(() => {
    if (onSearch) {
      // API mode: use async results when available; fall back to static items
      // when the query is empty (browse/idle state).
      const source = asyncResults ?? (search.trim() ? [] : items);
      return activeGroup
        ? source.filter((item) => item.group === activeGroup)
        : source;
    }
    // Static mode: filter in-memory as before.
    const q = search.toLowerCase();
    return items.filter((item) => {
      const matchesSearch =
        item.label.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q) ||
        (item.group ?? "").toLowerCase().includes(q);
      const matchesGroup = !activeGroup || item.group === activeGroup;
      return matchesSearch && matchesGroup;
    });
  }, [items, search, activeGroup, onSearch, asyncResults]);

  const sections = useMemo(() => {
    const map: Record<string, CommandItem[]> = {};
    for (const item of filtered) {
      const key = item.group ?? "";
      (map[key] ??= []).push(item);
    }
    return Object.entries(map).map(([title, data]) => ({ title, data }));
  }, [filtered]);

  // Sets `search` and, in the same event, whatever async-search state that
  // change implies — not via the debounce effect above, which only ever
  // reacts to an already-committed `search` value one render later.
  const handleSearchChange = useCallback(
    (value: string) => {
      setSearch(value);
      if (!onSearch) return;
      if (value.trim()) {
        setIsLoading(true);
      } else {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        abortRef.current?.abort();
        setAsyncResults(null);
        setIsLoading(false);
      }
    },
    [onSearch],
  );

  const close = useCallback(() => {
    onOpenChange(false);
    setSearch("");
    setActiveGroup(null);
    setAsyncResults(null);
    setIsLoading(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    abortRef.current?.abort();
  }, [onOpenChange]);

  const handleSelect = useCallback(
    (item: CommandItem) => {
      if (item.disabled) return;
      item.onSelect?.();
      onSelect?.(item.value, item);
      close();
    },
    [onSelect, close],
  );

  // Only update when the measured value actually changes to prevent a
  // spurious re-render on every layout pass.
  const handleResultsLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    setResultsWidth((prev) => (prev === w ? prev : w));
  }, []);

  const renderSectionHeader = useCallback(
    ({ section }: { section: { title: string } }) => (
      <SectionHeaderRow title={section.title} showHeader={!activeGroup} />
    ),
    [activeGroup],
  );

  const renderListItem = useCallback(
    ({ item }: { item: CommandItem }) =>
      renderItem ? (
        renderItem(item, () => handleSelect(item))
      ) : (
        <ListItemRow item={item} onSelect={() => handleSelect(item)} />
      ),
    [renderItem, handleSelect],
  );

  // Height the panel chrome occupies below the results area:
  //   search input (52) + pills row (45) + safe-area bottom + vertical padding
  const CHROME_H = 52 + (groups.length > 0 ? 45 : 0) + insets.bottom + 24;

  // Available vertical space between the status bar and the top of the keyboard.
  // screenHeight from useWindowDimensions is orientation-aware, so this works
  // correctly in both portrait and landscape on any device size.
  const availableHeight = screenHeight - keyboardHeight - insets.top - CHROME_H;

  const resultsStyle = isNative
    ? { maxHeight: Math.max(120, availableHeight) }
    : { flex: 1 };

  const Results = (
    <Glass
      interactive
      radius={isNative ? 16 : undefined}
      fallbackClassName={
        isNative ? "bg-card border border-border" : "bg-transparent"
      }
      hideBorder={!isNative}
      disabled={!isNative}
      className="max-h-125"
    >
      {isLoading ? (
        <View
          style={{ height: 80, alignItems: "center", justifyContent: "center" }}
        >
          <ActivityIndicator
            size="small"
            color={dark ? "#a1a1aa" : "#71717a"}
          />
        </View>
      ) : filtered.length === 0 ? (
        <View
          style={{ height: 80, alignItems: "center", justifyContent: "center" }}
        >
          <Text className="text-sm text-muted-foreground">{emptyText}</Text>
        </View>
      ) : layout === "grid" ? (
        <ScrollView
          keyboardShouldPersistTaps="always"
          style={resultsStyle}
          onLayout={handleResultsLayout}
        >
          {sections.map((section) => (
            <React.Fragment key={section.title}>
              <SectionHeaderRow
                title={section.title}
                showHeader={!activeGroup}
              />
              <Grid
                data={section.data}
                columns={autoColumns}
                gap={2}
                keyExtractor={(item) => item.value}
                renderItem={({ item }) =>
                  renderItem ? (
                    renderItem(item, () => handleSelect(item))
                  ) : (
                    <GridItemCard
                      item={item}
                      onSelect={() => handleSelect(item)}
                      showGroup={!activeGroup}
                    />
                  )
                }
                scrollEnabled={false}
                contentContainerStyle={{ padding: 8 }}
              />
            </React.Fragment>
          ))}
        </ScrollView>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.value}
          keyboardShouldPersistTaps="always"
          style={resultsStyle}
          renderSectionHeader={renderSectionHeader}
          renderItem={renderListItem}
          stickySectionHeadersEnabled={false}
        />
      )}
    </Glass>
  );

  // ── Native: bottom-sheet, input below results ─────────────────────────────
  if (isNative) {
    return (
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={close}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={{ flex: 1, alignItems: "center", justifyContent: "flex-end" }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable style={{ flex: 1 }} onPress={close} />
          <View
            className="transparent"
            style={{
              overflow: "hidden",
              paddingHorizontal: 12,
              width: "100%",
              maxWidth: 600,
              gap: 12,
            }}
          >
            {Results}
            <GroupPillsRow
              groups={groups}
              activeGroup={activeGroup}
              onGroupChange={setActiveGroup}
            />
            <SearchInputRow
              search={search}
              onSearchChange={handleSearchChange}
              placeholder={placeholder}
              dark={dark}
              onClose={close}
            />
            <View style={{ height: InsetBottom - 12 }} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  // ── Web: centered palette, input at top ───────────────────────────────────
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={close}
      style={{ width: "100%" }}
    >
      <Pressable
        className="flex-1 flex flex-col items-center bg-black/50 justify-start pt-24 px-4"
        onPress={close}
      >
        <Pressable
          className={cn(
            "px-2 rounded-xl shadow-lg overflow-hidden max-h-[70%] max-w-5xl w-full",
            isNative ? "transparent" : "bg-card",
            "border border-border",
            className,
          )}
          onPress={() => {}}
          style={{ gap: 12 }}
        >
          <SearchInputRow
            search={search}
            onSearchChange={setSearch}
            placeholder={placeholder}
            dark={dark}
            onClose={close}
          />
          <GroupPillsRow
            groups={groups}
            activeGroup={activeGroup}
            onGroupChange={setActiveGroup}
          />
          {Results}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Convenience sub-components ─────────────────────────────────────────────

export interface CommandInputProps extends React.ComponentPropsWithoutRef<
  typeof TextInput
> {
  className?: string;
}

export function CommandInput({ className, ...props }: CommandInputProps) {
  const dark = useColorScheme() === "dark";
  return (
    <TextInput
      className={cn(
        "min-h-12 px-4 text-base text-foreground border-b border-border",
        className,
      )}
      placeholderTextColor={dark ? "#a1a1aa" : "#71717a"}
      {...props}
    />
  );
}

export function CommandEmpty({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={cn("py-8 items-center", className)}>
      <Text className="text-sm text-muted-foreground">
        {children ?? "No results found."}
      </Text>
    </View>
  );
}

export function CommandSeparator({ className }: { className?: string }) {
  return <View className={cn("h-px bg-border", className)} />;
}
