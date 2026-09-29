import { useState, type ReactNode, type Ref } from "react";
import { Pressable, View, type TextInput } from "react-native";
import { Glass } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Input } from "@/components/ui/input";
import { useThemeColor } from "@/hooks/use-theme-color";

const SIZE = 44;
const ICON_INSET = 14;
const ICON_GAP = 8;

/** `md`: the default. `sm`: compact type and icons for a denser toolbar
 * (the wide screen header). */
const SIZES = {
  md: { icon: 16, closeIcon: 16, gap: 12, text: "text-base" },
  sm: { icon: 15, closeIcon: 13, gap: 8, text: "text-sm" },
} as const;

export interface SearchFieldProps {
  value: string;
  onChangeText: (value: string) => void;
  /** The keyboard's search/return key. */
  onSubmit?: (value: string) => void;
  /** Shows the glass ✕ button beside the field. */
  onClose?: () => void;
  placeholder?: string;
  inputRef?: Ref<TextInput>;
  returnKeyType?: "search" | "done";
  closeAccessibilityLabel?: string;
  /** Extra glass buttons between the field and the close button. */
  accessories?: ReactNode;
  /** Width reserved for `accessories` (each: 44 + the size's gap). */
  accessoriesWidth?: number;
  size?: keyof typeof SIZES;
}

/**
 * Glass pill search input — magnifying glass, a clear ✕ once there's text,
 * and an optional glass close button beside it. Shared by the screen search
 * takeover and the Select/Combobox search sheets.
 *
 * GlassView needs a genuinely resolved pixel width to mount its material —
 * a bare `flex: 1` isn't enough — so the row measures itself and gives the
 * pill an explicit width.
 */
export function SearchField({
  value,
  onChangeText,
  onSubmit,
  onClose,
  placeholder = "Search…",
  inputRef,
  returnKeyType = "search",
  closeAccessibilityLabel = "Close",
  accessories,
  accessoriesWidth = 0,
  size = "md",
}: SearchFieldProps) {
  const [rowWidth, setRowWidth] = useState(0);
  const muted = useThemeColor("muted-foreground");
  const { icon, closeIcon, gap, text } = SIZES[size];
  const reserved = (onClose ? SIZE + gap : 0) + accessoriesWidth;

  return (
    <View
      className="w-full flex-row items-center justify-between"
      style={{ minHeight: SIZE }}
      onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
    >
      <Glass
        interactive
        radius={SIZE / 2}
        fallbackClassName="bg-card border border-border"
        className="relative"
        style={{
          height: SIZE,
          width: rowWidth ? rowWidth - reserved : "100%",
          alignItems: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: ICON_INSET,
            top: 0,
            bottom: 0,
            justifyContent: "center",
            zIndex: 1,
          }}
        >
          <IconSymbol name="magnifyingglass" size={icon} color={muted} />
        </View>
        {value.length > 0 ? (
          <Pressable
            onPress={() => onChangeText("")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear"
            style={{
              position: "absolute",
              right: ICON_INSET,
              top: 0,
              bottom: 0,
              justifyContent: "center",
              zIndex: 1,
            }}
          >
            <IconSymbol name="xmark.circle.fill" size={icon} color={muted} />
          </Pressable>
        ) : null}
        <Input
          ref={inputRef}
          className={`${text} text-foreground focus:outline-none bg-transparent min-h-10.5 px-1 py-0 m-0`}
          style={{
            height: SIZE,
            width: "100%",
            marginHorizontal: ICON_INSET + icon + ICON_GAP,
          }}
          placeholder={placeholder}
          placeholderTextColor={muted}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={() => onSubmit?.(value)}
          returnKeyType={returnKeyType}
          autoCapitalize="none"
          autoCorrect={false}
          variant="ghost"
        />
      </Glass>

      {accessories}

      {onClose ? (
        <HapticPressable
          glass
          interactive
          radius={SIZE / 2}
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={closeAccessibilityLabel}
          style={{
            height: SIZE,
            width: SIZE,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconSymbol name="xmark" size={closeIcon} color={muted} />
        </HapticPressable>
      ) : null}
    </View>
  );
}
