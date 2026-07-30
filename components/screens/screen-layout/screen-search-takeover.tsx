import { useEffect, useState } from "react";
import { View, Pressable, StyleSheet, Platform } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Extrapolation,
  interpolate,
} from "react-native-reanimated";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { duration, entering, exiting } from "@/components/ui/animate";
import { Input } from "@/components/ui/input";
import { TOP_BAR_H, ACTION_BTN_SIZE, WIDE_MAX_WIDTH } from "./constants";
import Svg, { Path } from "react-native-svg";

interface ScreenSearchTakeoverProps {
  placeholder?: string;
  query: string;
  onChangeText: (q: string) => void;
  /** Fired when the user presses the keyboard's search/return key —
   * committing the current text as an explicit action, not on every
   * keystroke (see screen-header-row.tsx's commitSearch). */
  onSubmit: (q: string) => void;
  onClose: () => void;
}

function SearchBackdrop() {
  return (
    <AdaptiveView
      style={[StyleSheet.absoluteFillObject, { zIndex: 1 }]}
      blurIntensity={80}
      activate={Platform.OS !== "android"}
      className="bg-card"
      glassEffect="regular"
      opacity={1}
    />
  );
}

/**
 * Replaces the ENTIRE header row (title + back button both disappear) —
 * pill input + separate circular close button occupying the same row
 * position the ellipsis/action button used to be in. Mirrors
 * command-menu.tsx's SearchInputRow spacing.
 */
export function ScreenSearchTakeoverMobile({
  placeholder,
  query,
  onChangeText,
  onSubmit,
  onClose,
}: ScreenSearchTakeoverProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const mutedColor = useThemeColor("muted-foreground");

  return (
    <Animated.View
      entering={entering.fadeIn}
      exiting={exiting.fadeOut}
      className="flex-row items-center justify-between w-full bg-transparent"
      style={{ minHeight: TOP_BAR_H }}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <View
        className="flex-row items-center rounded-full border border-border px-4 relative overflow-hidden"
        style={{
          height: ACTION_BTN_SIZE,
          width: containerWidth - 60,
        }}
      >
        <SearchBackdrop />
        <Svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#71717a"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ zIndex: 10 }}
        >
          <Path d="M11 17.25a6.25 6.25 0 1 1 0-12.5 6.25 6.25 0 0 1 0 12.5Z" />
          <Path d="m16 16 4.5 4.5" />
        </Svg>
        <Input
          className="flex-1 text-base text-foreground focus:outline-none bg-transparent min-h-10.5 px-1 py-0 m-0"
          style={{ height: ACTION_BTN_SIZE, width: "100%", zIndex: 2 }}
          placeholder={placeholder ?? "Search…"}
          placeholderTextColor={mutedColor}
          value={query}
          onChangeText={onChangeText}
          onSubmitEditing={() => onSubmit(query)}
          autoFocus
          returnKeyType="search"
          variant="ghost"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => onChangeText("")}
            hitSlop={8}
            style={{ zIndex: 3 }}
          >
            <IconSymbol name="xmark.circle.fill" size={16} color={mutedColor} />
          </Pressable>
        ) : null}
      </View>

      <HapticPressable
        onPress={() => {
          onClose();
          onSubmit(query);
        }}
        hitSlop={8}
        className="rounded-full transparent relative flex-row items-center justify-center overflow-hidden border border-border"
        style={{ height: ACTION_BTN_SIZE, width: ACTION_BTN_SIZE }}
      >
        <SearchBackdrop />
        <IconSymbol
          name="xmark"
          size={16}
          color={mutedColor}
          style={{ zIndex: 2 }}
        />
      </HapticPressable>
    </Animated.View>
  );
}

/**
 * Width-morph, not an instant swap — the search-idle button (a 40x40
 * circle) and the input share one animated container whose width grows
 * from ACTION_BTN_SIZE to WIDE_MAX_WIDTH. The magnifying-glass icon stays
 * pinned to the left edge throughout, so it reads as one continuous
 * element growing rather than two different things cross-fading. Lives in
 * its own flex slot — doesn't push tabs/actions siblings.
 */
export function ScreenSearchTakeoverWide({
  placeholder,
  query,
  onChangeText,
  onSubmit,
  onClose,
}: ScreenSearchTakeoverProps) {
  const mutedColor = useThemeColor("muted-foreground");
  const width = useSharedValue(ACTION_BTN_SIZE);

  useEffect(() => {
    width.value = withTiming(WIDE_MAX_WIDTH, {
      duration: duration.normal,
    });
    return () => {
      width.value = ACTION_BTN_SIZE;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const containerStyle = useAnimatedStyle(() => ({ width: width.value }));
  const controlsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      width.value,
      [
        ACTION_BTN_SIZE,
        ACTION_BTN_SIZE + (WIDE_MAX_WIDTH - ACTION_BTN_SIZE) * 0.5,
      ],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <Animated.View
      className="flex-row items-center gap-2  overflow-hidden bg-transparent"
      style={[{ height: ACTION_BTN_SIZE }, containerStyle]}
    >
      <Animated.View
        className="flex-1 flex-row items-center gap-2"
        style={controlsStyle}
        pointerEvents="box-none"
      >
        <View className="flex-1 flex-row items-center gap-2 border border-border rounded-full px-3 relative overflow-hidden">
          <IconSymbol
            name="magnifyingglass"
            size={15}
            color={mutedColor}
            style={{ zIndex: 2 }}
          />
          <Input
            className="flex-1 text-sm text-foreground border-none bg-transparent min-h-10.5"
            style={{ padding: 0, zIndex: 3 }}
            placeholder={placeholder ?? "Search…"}
            placeholderTextColor={mutedColor}
            value={query}
            onChangeText={onChangeText}
            onSubmitEditing={() => onSubmit(query)}
            autoFocus
            returnKeyType="search"
            variant="ghost"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => onChangeText("")}
              hitSlop={8}
              style={{
                zIndex: 2,
              }}
            >
              <IconSymbol
                name="xmark.circle.fill"
                size={15}
                color={mutedColor}
              />
            </Pressable>
          ) : null}
          <SearchBackdrop />
        </View>

        <View style={styles.closeButton} className="border border-border">
          <SearchBackdrop />
          <Pressable
            onPress={() => {
              onClose();
              onSubmit(query);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close search"
            style={{ zIndex: 2 }}
          >
            <IconSymbol name="xmark" size={13} color={mutedColor} />
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  closeButton: {
    position: "relative",
    width: ACTION_BTN_SIZE,
    height: ACTION_BTN_SIZE,
    borderRadius: ACTION_BTN_SIZE,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
