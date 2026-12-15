import { Text } from "react-native";
import type { Href } from "expo-router";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { ListRow } from "@/components/ui/list-row";
import { cn } from "@/lib/utils";

/**
 * Trailing-edge rendering for the row. Auto-inferred from props when
 * omitted; `button` (a centred label, no icon or accessory — e.g. Sign out)
 * is explicit-only.
 */
type SettingsRowVariant =
  "default" | "link" | "switch" | "label-only" | "button";

interface SettingsRowProps {
  /** SF Symbol — a plain glyph (no tinted badge), as Revolut's settings. */
  icon?: string;
  label: string;
  subtitle?: string;
  /** Internal route — pressing the row pushes it. */
  href?: Href;
  /** External URL — opened via ExternalLink, with an outward arrow. */
  externalHref?: string;
  onPress?: () => void;
  /** Static trailing value (e.g. a version number). */
  rightLabel?: string;
  /** Presence of onSwitchChange turns the row into a toggle — only the
   * switch is pressable (matches iOS Settings). */
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  disabled?: boolean;
  destructive?: boolean;
  variant?: SettingsRowVariant;
}

/** A settings row — ListRow with the settings screens' prop names. */
export function SettingsRow({
  icon,
  label,
  subtitle,
  href,
  externalHref,
  onPress,
  rightLabel,
  switchValue,
  onSwitchChange,
  disabled,
  destructive,
  variant,
}: SettingsRowProps) {
  if (variant === "button") {
    return (
      <HapticPressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        className="min-h-14 items-center justify-center px-4 py-3.5 active:opacity-60"
      >
        <Text
          className={cn(
            "text-base font-medium",
            destructive ? "text-danger" : "text-foreground",
          )}
        >
          {label}
        </Text>
      </HapticPressable>
    );
  }
  return (
    <ListRow
      icon={icon}
      title={label}
      subtitle={subtitle}
      href={href}
      externalHref={externalHref}
      onPress={onPress}
      value={
        rightLabel ? (
          <Text className="text-base text-muted-foreground" numberOfLines={1}>
            {rightLabel}
          </Text>
        ) : undefined
      }
      switchValue={switchValue}
      onSwitchChange={onSwitchChange}
      disabled={disabled}
      destructive={destructive}
    />
  );
}
