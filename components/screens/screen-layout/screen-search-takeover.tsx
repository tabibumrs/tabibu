import { useEffect, useRef, useState } from "react";
import { Pressable, View, type TextInput } from "react-native";
import { Glass } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { Input } from "@/components/ui/input";
import { ACTION_BTN_SIZE, WIDE_MAX_WIDTH } from "./constants";

const SEARCH_ICON = 14;
const SEARCH_ICON_GAP = 8;

interface ScreenSearchTakeoverProps {
  placeholder?: string;
  query: string;
  onChangeText: (q: string) => void;
  /** Fired when the user presses the keyboard's search/return key —
   * committing the current text as an explicit action, not on every
   * keystroke (see screen-header-row.tsx's commitSearch). */
  onSubmit: (q: string) => void;
  onClose: () => void;
  searchExpanded: boolean;
}

/**
 * Replaces the entire header row (title + back button disappear) with a
 * pill input + close button. Mirrors command-menu.tsx's SearchInputRow
 * spacing. Mounted persistently by screen-header-row.tsx's
 * `MorphingContainer` (no entering/exiting animation) — `width` is the
 * caller's already-measured row width; there's no real layout to resolve a
 * `"100%"` fallback against otherwise.
 *
 * `hasFilters`/`onOpenFilters` add a filter pill before the close button —
 * mobile-only (see `ScreenSearchTakeoverWide`'s own note). On wide, the
 * takeover replaces only the title, so `ScreenActionsRow`'s own filter
 * button stays on screen throughout; on mobile it replaces the whole header
 * row including that button, which otherwise leaves search with no way to
 * reach filters at all while it's open. Reuses the exact `hasFilters` check
 * and `onPress` screen-header-row.tsx already builds for that button — same
 * condition, same sheet, not a second copy of either.
 */
export function ScreenSearchTakeoverMobile({
  placeholder,
  query,
  onChangeText,
  onSubmit,
  onClose,
  width,
  searchExpanded,
  hasFilters,
  onOpenFilters,
}: ScreenSearchTakeoverProps & {
  width?: number;
  hasFilters?: boolean;
  onOpenFilters?: () => void;
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const mutedColor = useThemeColor("muted-foreground");
  const inputRef = useRef<TextInput>(null);
  const showFilterButton = !!hasFilters && !!onOpenFilters;
  // Each pill costs its own width (ACTION_BTN_SIZE) plus the gap
  // `justify-between` puts before it — reserve one more of those when the
  // filter button joins the close button.
  const reservedWidth = showFilterButton ? 100 : 40;

  // `autoFocus` only fires at mount, dead now that this stays mounted
  // permanently — focus imperatively instead, reactive to `searchExpanded`.
  useEffect(() => {
    if (searchExpanded) inputRef.current?.focus();
  }, [searchExpanded]);

  return (
    <View
      className="flex-row items-center justify-between bg-transparent"
      style={{ minHeight: 54, width: width ?? "100%" }}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <Glass
        interactive
        radius={ACTION_BTN_SIZE / 2}
        fallbackClassName="bg-card border border-border"
        className="relative"
        style={{
          height: ACTION_BTN_SIZE,
          width: containerWidth - reservedWidth,
          alignItems: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: SEARCH_ICON,
            top: 0,
            bottom: 0,
            justifyContent: "center",
            zIndex: 1,
          }}
        >
          <IconSymbol name="magnifyingglass" size={16} color={mutedColor} />
        </View>
        {query.length > 0 ? (
          <Pressable
            onPress={() => onChangeText("")}
            hitSlop={8}
            style={{
              position: "absolute",
              right: SEARCH_ICON,
              top: 0,
              bottom: 0,
              justifyContent: "center",
              zIndex: 1,
            }}
          >
            <IconSymbol name="xmark.circle.fill" size={16} color={mutedColor} />
          </Pressable>
        ) : null}
        <Input
          ref={inputRef}
          className="text-base text-foreground focus:outline-none bg-transparent min-h-10.5 px-1 py-0 m-0"
          style={{
            height: ACTION_BTN_SIZE,
            width: "100%",
            paddingHorizontal: SEARCH_ICON + 16 + SEARCH_ICON_GAP,
          }}
          placeholder={placeholder ?? "Search…"}
          placeholderTextColor={mutedColor}
          value={query}
          onChangeText={onChangeText}
          onSubmitEditing={() => onSubmit(query)}
          returnKeyType="search"
          variant="ghost"
        />
      </Glass>

      {showFilterButton ? (
        <Glass
          interactive
          radius={ACTION_BTN_SIZE / 2}
          fallbackClassName="bg-card border border-border"
          style={{
            height: ACTION_BTN_SIZE,
            width: ACTION_BTN_SIZE,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <HapticPressable
            onPress={onOpenFilters}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Filters"
            style={{
              height: ACTION_BTN_SIZE,
              width: ACTION_BTN_SIZE,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconSymbol
              name="line.3.horizontal.decrease"
              size={16}
              color={mutedColor}
            />
          </HapticPressable>
        </Glass>
      ) : null}

      <Glass
        interactive
        radius={ACTION_BTN_SIZE / 2}
        fallbackClassName="bg-card border border-border"
        style={{
          height: ACTION_BTN_SIZE,
          width: ACTION_BTN_SIZE,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <HapticPressable
          onPress={() => {
            onClose();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close search"
          style={{
            height: ACTION_BTN_SIZE,
            width: ACTION_BTN_SIZE,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconSymbol name="xmark" size={16} color={mutedColor} />
        </HapticPressable>
      </Glass>
    </View>
  );
}

/**
 * Static, fixed-size pill (input + close button) — no width-morph of its
 * own. `MorphingContainer` owns the grow/reveal transition at the outer
 * level; animating width here too would fight it.
 */
export function ScreenSearchTakeoverWide({
  placeholder,
  query,
  onChangeText,
  onSubmit,
  onClose,
  searchExpanded,
}: ScreenSearchTakeoverProps) {
  const mutedColor = useThemeColor("muted-foreground");
  const inputRef = useRef<TextInput>(null);
  // GlassView needs a genuinely resolved pixel size to mount its material —
  // a bare `flex: 1` isn't enough (confirmed against the fixed-size close
  // button beside it, which does render real glass) — so this gets an
  // explicit width instead.
  const inputWidth = WIDE_MAX_WIDTH - ACTION_BTN_SIZE - 36;

  // `autoFocus` only fires at mount, dead now that this stays mounted
  // permanently — focus imperatively instead, reactive to `searchExpanded`.
  useEffect(() => {
    if (searchExpanded) inputRef.current?.focus();
  }, [searchExpanded]);

  return (
    <View
      className="flex-row items-center gap-2 bg-transparent p-3 h-full"
      style={{ width: WIDE_MAX_WIDTH }}
    >
      <Glass
        interactive
        radius={ACTION_BTN_SIZE / 2}
        fallbackClassName="bg-card border border-border"
        className="relative"
        style={{
          width: inputWidth,
          alignItems: "center",
          height: ACTION_BTN_SIZE,
        }}
      >
        {/* Manually-positioned icons, not `Input`'s own `startContent`/
            `endContent` — see ScreenSearchTakeoverMobile's own note on
            why, the trailing clear button especially. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: SEARCH_ICON,
            top: 0,
            bottom: 0,
            justifyContent: "center",
            zIndex: 1,
          }}
        >
          <IconSymbol name="magnifyingglass" size={15} color={mutedColor} />
        </View>
        {query.length > 0 ? (
          <Pressable
            onPress={() => onChangeText("")}
            hitSlop={8}
            style={{
              position: "absolute",
              right: SEARCH_ICON,
              top: 0,
              bottom: 0,
              justifyContent: "center",
              zIndex: 1,
            }}
          >
            <IconSymbol name="xmark.circle.fill" size={15} color={mutedColor} />
          </Pressable>
        ) : null}
        <Input
          ref={inputRef}
          className="text-sm text-foreground border-none bg-transparent min-h-10"
          style={{
            padding: 0,
            width: inputWidth,
            paddingHorizontal: SEARCH_ICON + 15 + SEARCH_ICON_GAP,
          }}
          placeholder={placeholder ?? "Search…"}
          placeholderTextColor={mutedColor}
          value={query}
          onChangeText={onChangeText}
          onSubmitEditing={() => onSubmit(query)}
          returnKeyType="search"
          variant="ghost"
        />
      </Glass>

      <Glass
        interactive
        radius={ACTION_BTN_SIZE / 2}
        fallbackClassName="bg-card border border-border"
        style={{
          width: ACTION_BTN_SIZE,
          height: ACTION_BTN_SIZE,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Pressable
          onPress={() => {
            onClose();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close search"
          style={{
            width: ACTION_BTN_SIZE,
            height: ACTION_BTN_SIZE,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconSymbol name="xmark" size={13} color={mutedColor} />
        </Pressable>
      </Glass>
    </View>
  );
}
