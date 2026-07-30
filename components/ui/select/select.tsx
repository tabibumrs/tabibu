import React, { useState, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  Dimensions,
  useColorScheme,
  Platform,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";
import Svg, { Path } from "react-native-svg";
import { Input } from "@/components/ui/input";
import { AdaptiveView } from "../adaptive-view";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";

export interface SelectOption {
  label: string;
  value: string;
  icon?: React.ReactNode;
}

export interface SelectProps {
  className?: string;
  contentClassName?: string;
  placeholder?: string;
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  label?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
}

export function Select({
  className,
  contentClassName,
  placeholder = "Select...",
  options,
  value,
  onValueChange,
  label,
  searchable = false,
  searchPlaceholder = "Search...",
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const triggerRef = useRef<View>(null);
  const dark = useColorScheme() === "dark";
  const caret = dark ? "#fafafa" : "#18181b";
  const [pos, setPos] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const insets = useSafeAreaInsets();
  const isAndroid = Platform.OS === "android";
  // Fabric (new arch, mandatory on Expo SDK 55+) reports measureInWindow
  // excluding the safe-area top inset on both iOS and Android edge-to-edge,
  // but Modal (with statusBarTranslucent) renders from the screen origin.
  // Add the inset back so the dropdown anchors to the trigger visually.
  const isNewArch = !!(globalThis as { nativeFabricUIManager?: unknown })
    .nativeFabricUIManager;
  const yOffset = isNewArch ? insets.top : 0;
  const selected = options.find((o) => o.value === value);
  const filtered =
    searchable && search
      ? options.filter((o) =>
          o.label.toLowerCase().includes(search.toLowerCase()),
        )
      : options;
  const keyboardHeight = useKeyboardHeight();

  const handleOpen = () => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      const ny = isAndroid && searchable ? height - keyboardHeight : y;
      setPos({ x, y: ny, w: width, h: height });
      setOpen(true);
    });
  };

  const close = () => {
    setOpen(false);
    setSearch("");
  };
  const pick = (val: string) => {
    onValueChange?.(val);
    close();
  };

  const screenH = Dimensions.get("screen").height;
  const visibleH = screenH - keyboardHeight;
  const triggerY = pos.y + yOffset;
  const belowY = triggerY + pos.h + 4;
  const searchBoxH = searchable ? 60 : 0;
  const idealListH = Math.min(filtered.length * 48, 264);
  const fitsBelow = belowY + idealListH + searchBoxH < visibleH;

  const margin = 8;
  const availableListH = fitsBelow
    ? visibleH - belowY - searchBoxH - margin
    : triggerY - 4 - searchBoxH - margin;
  const listH = Math.max(48, Math.min(idealListH, availableListH));
  return (
    <View collapsable={false}>
      <Pressable
        ref={triggerRef}
        className={cn(
          "flex-row items-center justify-between h-12 px-4 border border-input rounded-2xl bg-background active:bg-accent/30 border-continuous",
          className,
        )}
        onPress={handleOpen}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={label ?? placeholder}
      >
        <Text
          className={cn(
            "text-base flex-1",
            selected ? "text-foreground" : "text-muted-foreground",
          )}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder}
        </Text>
        <Svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#71717a"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="m6 9 6 6 6-6" />
        </Svg>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={close}
        statusBarTranslucent
      >
        <Pressable
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          onPress={close}
        />
        <View
          style={{
            position: "absolute",
            left: pos.x,
            width: pos.w,
            ...(fitsBelow
              ? { top: belowY }
              : { bottom: screenH - triggerY + 4 }),
          }}
          className={cn(
            "rounded-xl border border-border relative shadow-2xl overflow-hidden",
            contentClassName,
          )}
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            activate={Platform.OS !== "android"}
            className="bg-card"
            glassEffect="regular"
            opacity={1}
          />
          {searchable && (
            <View className="px-3 pt-3 pb-2">
              <Input
                className="h-11 px-4 rounded-xl border border-input bg-background/50 text-foreground text-base"
                placeholder={searchPlaceholder}
                placeholderTextColor={dark ? "#a1a1aa" : "#71717a"}
                keyboardAppearance={dark ? "dark" : "light"}
                selectionColor={caret}
                cursorColor={caret}
                value={search}
                onChangeText={setSearch}
                autoFocus
              />
            </View>
          )}

          <ScrollView
            style={{ height: listH }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {filtered.map((o) => {
              const isSelected = o.value === value;
              return (
                <Pressable
                  key={o.value}
                  className={cn(
                    "flex-row items-center gap-2 h-12 px-4 active:bg-accent/50",
                    isSelected && "bg-accent",
                  )}
                  onPress={() => pick(o.value)}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  {o.icon}
                  <Text
                    className={cn(
                      "flex-1 text-base text-foreground",
                      isSelected && "font-semibold",
                    )}
                    numberOfLines={1}
                  >
                    {o.label}
                  </Text>
                  {isSelected && (
                    <Text className="text-base text-primary font-bold">✓</Text>
                  )}
                </Pressable>
              );
            })}
            {filtered.length === 0 && (
              <View className="h-12 items-center justify-center">
                <Text className="text-sm text-muted-foreground">
                  No results
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
