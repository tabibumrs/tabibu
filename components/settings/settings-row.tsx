import { Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { ExternalLink } from "@/components/ui/external-link";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Switch } from "@/components/ui/switch/switch";
import { useThemeColor } from "@/hooks/use-theme-color";

/**
 * Determines what renders on the row's trailing edge — the single source
 * of truth for that, rather than inferring it ad hoc from which props
 * happen to be set. Omit `variant` and it's inferred from props (switch >
 * label-only > link > default) for zero-diff backward compatibility with
 * every existing call site; pass it explicitly to override that guess
 * (e.g. an `href` row that should still show the "link" arrow).
 *
 * - `default`: chevron.right — drilling down within this app.
 * - `link`: a top-right arrow instead of a chevron — matches iOS's own
 *   convention of distinguishing "this leaves the app" (external URL)
 *   from "this pushes another screen." Auto-inferred whenever
 *   `externalHref` is set.
 * - `switch`: a Switch control; the row itself stops being pressable,
 *   only the switch is (matches iOS Settings).
 * - `label-only`: a static trailing value (e.g. a version number), no
 *   icon — auto-inferred whenever `rightLabel` is set on a
 *   non-interactive row.
 * - `button`: no leading icon, no trailing accessory — just the label,
 *   centered (e.g. "Sign Out"). Combine with `destructive` for red text.
 *   Explicit-only, never auto-inferred.
 */
type SettingsRowVariant =
  | "default"
  | "link"
  | "switch"
  | "label-only"
  | "button";

interface SettingsRowProps {
  /** SF Symbol name, rendered in a soft tinted badge. Omit for a row with no leading icon. */
  icon?: string;
  label: string;
  subtitle?: string;
  /** Internal route — pressing the row pushes it. */
  href?: Href;
  /** External URL — pressing the row opens it via ExternalLink instead of router.push. */
  externalHref?: string;
  onPress?: () => void;
  /** Static trailing value (e.g. a version number) — mutually exclusive with a switch. */
  rightLabel?: string;
  /** Presence of onSwitchChange turns the row into a toggle — the row itself
   * stops being pressable, only the switch is (matches iOS Settings). */
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  disabled?: boolean;
  destructive?: boolean;
  /** @see SettingsRowVariant — auto-inferred from other props when omitted. */
  variant?: SettingsRowVariant;
}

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
  const mutedFgColor = useThemeColor("muted-foreground");
  const accentFgColor = useThemeColor("accent-foreground");
  const dangerColor = useThemeColor("danger");
  const fgColor = useThemeColor("foreground");

  const hasSwitch = onSwitchChange != null;
  const isInteractive = !hasSwitch && !!(href || externalHref || onPress);
  const effectiveVariant: SettingsRowVariant =
    variant ??
    (hasSwitch
      ? "switch"
      : rightLabel
        ? "label-only"
        : externalHref
          ? "link"
          : "default");

  const body =
    effectiveVariant === "button" ? (
      <View className="items-center justify-center px-4 py-3">
        <Text
          className="text-base font-medium"
          style={{ color: destructive ? dangerColor : fgColor }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    ) : (
      <View className="flex-row items-center gap-3 px-4 py-3">
        {icon ? (
          <View
            className="items-center justify-center rounded-xl bg-accent"
            style={{ width: 32, height: 32 }}
          >
            <IconSymbol name={icon as any} size={17} color={accentFgColor} />
          </View>
        ) : null}
        <View className="min-w-0 flex-1">
          <Text
            className="text-base font-medium"
            style={{ color: destructive ? dangerColor : fgColor }}
            numberOfLines={1}
          >
            {label}
          </Text>
          {subtitle ? (
            <Text
              className="mt-0.5 text-xs"
              style={{ color: mutedFgColor }}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {effectiveVariant === "switch" ? (
          <Switch
            value={switchValue}
            onValueChange={onSwitchChange}
            disabled={disabled}
          />
        ) : effectiveVariant === "label-only" ? (
          rightLabel ? (
            <Text
              style={{ color: mutedFgColor, fontSize: 15 }}
              numberOfLines={1}
            >
              {rightLabel}
            </Text>
          ) : null
        ) : effectiveVariant === "link" ? (
          isInteractive ? (
            <IconSymbol name="arrow.up.right" size={15} color={mutedFgColor} />
          ) : null
        ) : isInteractive ? (
          <IconSymbol name="chevron.right" size={16} color={mutedFgColor} />
        ) : null}
      </View>
    );

  if (externalHref) {
    return (
      <ExternalLink
        href={externalHref as Href & string}
        asChild
        disabled={disabled}
      >
        <HapticPressable className="active:opacity-60">{body}</HapticPressable>
      </ExternalLink>
    );
  }

  if (href) {
    return (
      <HapticPressable
        onPress={() => router.push(href)}
        className="active:opacity-60"
        disabled={disabled}
      >
        {body}
      </HapticPressable>
    );
  }

  if (onPress) {
    return (
      <HapticPressable onPress={onPress} className="active:opacity-60">
        {body}
      </HapticPressable>
    );
  }

  return body;
}
