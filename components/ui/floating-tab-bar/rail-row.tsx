import React from "react";
import { View, Text, Pressable } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useThemeColor } from "@/hooks/use-theme-color";
import { MODULE_REGISTRY, type ScreenModule } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { ICON_SIZE, navColors } from "./constants";
import { s } from "./styles";

interface RailRowProps {
  module: ScreenModule;
  active: boolean;
  expanded: boolean;
  starred: boolean;
  canStar: boolean;
  onPress: () => void;
  onToggleStar: () => void;
  dark: boolean;
}

/** One sidebar row — icon, plus label and star toggle once the rail expands. */
export const RailRow = React.memo(function RailRow({
  module,
  active,
  expanded,
  starred,
  canStar,
  onPress,
  onToggleStar,
  dark,
}: RailRowProps) {
  const c = navColors(dark);
  const entry = MODULE_REGISTRY[module];
  const primaryColor = useThemeColor("primary");

  return (
    <HapticPressable
      onPress={onPress}
      // "link" (navigates to a module), not "button" — this row can contain
      // a real nested star-toggle button (below), and react-native-web maps
      // accessibilityRole="button" to a literal <button> element, which
      // can't legally contain another <button> (invalid nested DOM warning
      // on web). "link" isn't in RNW's role→element map, so it stays a
      // plain <div role="link">, which can.
      accessibilityRole="link"
      accessibilityLabel={entry.label}
      accessibilityState={{ selected: active }}
      style={s.row}
      className={cn(active && "bg-accent")}
    >
      <View style={s.iconSlot}>
        <IconSymbol
          name={entry.sfSymbol as any}
          size={ICON_SIZE}
          color={active ? primaryColor : c.inactive}
        />
      </View>
      {expanded && (
        <>
          <Text
            numberOfLines={1}
            style={[s.rowLabel, { color: active ? primaryColor : c.label }]}
          >
            {entry.label}
          </Text>
          {canStar && (
            <Pressable
              onPress={onToggleStar}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                starred ? `Unpin ${entry.label}` : `Pin ${entry.label}`
              }
              style={s.starBtn}
            >
              <IconSymbol
                name={starred ? "star.fill" : "star"}
                size={15}
                color={starred ? primaryColor : c.labelMuted}
              />
            </Pressable>
          )}
        </>
      )}
    </HapticPressable>
  );
});
