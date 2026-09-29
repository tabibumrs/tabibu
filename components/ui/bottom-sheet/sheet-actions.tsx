import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { springs } from "@/components/ui/animate";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Spinner } from "@/components/ui/spinner";
import { useThemeColor, type ColorToken } from "@/hooks/use-theme-color";

type IconSymbolName = React.ComponentProps<typeof IconSymbol>["name"];

/** One footer action a sheet declares — rendered by SheetActions, never as
 * free-form footer JSX. */
export interface SheetAction {
  key: string;
  /** Always the accessibility label; shown on screen only on the expanded
   * primary action. */
  label: string;
  /** SF Symbol name (IconSymbol). */
  icon: IconSymbolName;
  onPress: () => void;
  /** At most one per sheet. Always rendered in the centre, tinted; expands
   * to icon + label once the sheet is scrolled to the bottom. */
  primary?: boolean;
  /** Tint of the primary action. @default "primary" */
  tint?: ColorToken;
  disabled?: boolean;
  loading?: boolean;
}

const SIZE = 52;
const ICON = 20;
const PRIMARY_WIDTH = 168;
/** Gap between pills at rest — wide enough that each pill's glass stays
 * its own shape (flush pills merge and the primary's tint bleeds into its
 * neighbours). */
const GAP = 12;
/** Extra space opened either side of the primary once it expands. */
const DETACH = 8;

/**
 * Floating glass action row (Apple Maps), pinned as the sheet's footer.
 *
 * Every action is its own glass pill, always mounted — the Glass material
 * doesn't survive being unmounted and remounted between states, so nothing
 * here renders conditionally. At rest the pills sit evenly spaced (`GAP`),
 * each its own piece of glass. When the sheet reports
 * `atBottom` (scrolled to the end, or too short to scroll) and there's a
 * primary action, one spring drives the morph: the primary (always the
 * centre pill, always tinted) widens to icon + label while its neighbours
 * slide apart and detach from it (Revolut's scroll-to-bottom "Continue").
 */
export function SheetActions({
  actions,
  atBottom,
}: {
  actions: SheetAction[];
  atBottom: SharedValue<boolean>;
}) {
  const hasPrimary = actions.some((a) => a.primary);
  const progress = useDerivedValue<number>(() =>
    withSpring(hasPrimary && atBottom.value ? 1 : 0, springs.snappy),
  );

  // Primary always in the centre, the rest split either side of it.
  const primary = actions.find((a) => a.primary);
  const others = actions.filter((a) => !a.primary);
  const half = Math.ceil(others.length / 2);
  const ordered = primary
    ? [...others.slice(0, half), primary, ...others.slice(half)]
    : actions;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.row}>
        {ordered.map((action) => (
          <ActionPill key={action.key} action={action} progress={progress} />
        ))}
      </View>
    </View>
  );
}

function ActionPill({
  action,
  progress,
}: {
  action: SheetAction;
  progress: SharedValue<number>;
}) {
  const foreground = useThemeColor("foreground");
  const danger = action.tint === "danger" || action.tint === "destructive";
  const tintForeground = useThemeColor(
    danger ? "danger-foreground" : "primary-foreground",
  );
  const isPrimary = !!action.primary;
  const iconColor = isPrimary ? tintForeground : foreground;

  // Only the primary moves: it widens and opens extra space either side,
  // pushing its neighbours further out.
  const slotStyle = useAnimatedStyle(() =>
    isPrimary
      ? {
          width: SIZE + (PRIMARY_WIDTH - SIZE) * progress.value,
          marginHorizontal: DETACH * progress.value,
        }
      : { width: SIZE },
  );
  const labelStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    maxWidth: (PRIMARY_WIDTH - SIZE) * progress.value,
    marginLeft: isPrimary ? DETACH * progress.value : 0,
  }));

  return (
    <Animated.View style={[styles.slot, slotStyle]}>
      <HapticPressable
        glass
        interactive
        radius={SIZE / 2}
        backgroundColor={isPrimary ? (action.tint ?? "primary") : undefined}
        onPress={action.onPress}
        disabled={action.disabled || action.loading}
        // The sheet's consequential press is the one that earns a haptic.
        hapticsDisabled={!isPrimary}
        accessibilityRole="button"
        accessibilityLabel={action.label}
        style={[styles.pill, action.disabled && styles.disabled]}
      >
        {action.loading ? (
          <Spinner size="sm" />
        ) : (
          <IconSymbol name={action.icon} size={ICON} color={iconColor} />
        )}
        {isPrimary ? (
          <Animated.Text
            numberOfLines={1}
            style={[styles.label, { color: iconColor }, labelStyle]}
          >
            {action.label}
          </Animated.Text>
        ) : null}
      </HapticPressable>
    </Animated.View>
  );
}

/** Space the floating row takes at the bottom of the sheet — bottom padding
 * for the scroll content so the last row clears it. */
export const SHEET_ACTIONS_CLEARANCE = SIZE + 32;

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingTop: 8, paddingBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: GAP },
  slot: { height: SIZE },
  pill: {
    width: "100%",
    height: SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 16, fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
