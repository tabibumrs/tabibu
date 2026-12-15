import React, { type ReactElement } from "react";
import { Text, View } from "react-native";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Menu } from "@/components/ui/menu";
import { useThemeColor } from "@/hooks/use-theme-color";

type IconSymbolName = React.ComponentProps<typeof IconSymbol>["name"];

/** One row of a sheet's secondary-actions menu (the top-right ellipsis). */
export interface SheetMenuItem {
  key: string;
  label: string;
  /** SF Symbol name — drawn by the native menu on iOS, IconSymbol elsewhere. */
  icon: IconSymbolName;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

const BUTTON = 40;

/**
 * The chrome a BottomSheet lays over its `header`: a glass X (top-left, only
 * when the sheet isn't swipe-dismissable), a centred title, and a glass
 * ellipsis (top-right) opening the sheet's secondary actions as a native
 * menu — Revolut's transaction sheet. Returns the caller's own `header`
 * untouched when there's no chrome to draw.
 *
 * minHeight is unconditional whenever chrome shows: this View's own height
 * is what TrueSheetHeaderViewNativeComponent measures and sizes its native
 * container to (TrueSheetHeaderView.mm/.kt: `headerViewDidChangeSize`), and
 * an absolutely positioned child doesn't contribute to that measurement. A
 * button extending past a short header's real native bounds looks pressable
 * but its taps land on the sheet's own chrome instead.
 */
export function SheetHeaderChrome({
  header,
  title,
  showClose,
  onClose,
  onBack,
  menu,
}: {
  header?: ReactElement;
  title?: string;
  showClose: boolean;
  onClose: () => void;
  /** Shows a back chevron in the top-left slot (in place of the X) — for a
   * sheet that steps through its own content. */
  onBack?: () => void;
  menu?: SheetMenuItem[];
}) {
  const foreground = useThemeColor("foreground");
  const hasMenu = !!menu?.length;

  if (!showClose && !onBack && !hasMenu && !title) return header ?? null;

  return (
    <View style={{ minHeight: 56 }}>
      {title ? (
        <View
          pointerEvents="none"
          style={{ height: 64, paddingHorizontal: 16 + BUTTON + 12 }}
          className="items-center justify-center"
        >
          <Text
            numberOfLines={1}
            className="text-base font-semibold text-foreground"
          >
            {title}
          </Text>
        </View>
      ) : null}
      {header}
      {onBack || showClose ? (
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: 12, left: 16, zIndex: 10 }}
        >
          <HapticPressable
            glass
            interactive
            radius={BUTTON / 2}
            onPress={onBack ?? onClose}
            accessibilityLabel={onBack ? "Back" : "Close"}
            style={squareStyle}
          >
            <IconSymbol
              name={onBack ? "chevron.left" : "xmark"}
              size={16}
              color={foreground}
            />
          </HapticPressable>
        </View>
      ) : null}
      {hasMenu ? (
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: 12, right: 16, zIndex: 10 }}
        >
          <Menu native>
            <Menu.Trigger>
              <HapticPressable
                glass
                interactive
                radius={BUTTON / 2}
                accessibilityLabel="More actions"
                style={squareStyle}
              >
                <IconSymbol name="ellipsis" size={18} color={foreground} />
              </HapticPressable>
            </Menu.Trigger>
            <Menu.Content align="end">
              {menu!.map((item) => (
                <Menu.Item
                  key={item.key}
                  label={item.label}
                  systemImage={item.icon}
                  icon={
                    <IconSymbol name={item.icon} size={16} color={foreground} />
                  }
                  variant={item.destructive ? "destructive" : "default"}
                  disabled={item.disabled}
                  onSelect={item.onSelect}
                >
                  {item.label}
                </Menu.Item>
              ))}
            </Menu.Content>
          </Menu>
        </View>
      ) : null}
    </View>
  );
}

const squareStyle = {
  width: BUTTON,
  height: BUTTON,
  alignItems: "center",
  justifyContent: "center",
} as const;
