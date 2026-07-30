import { Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { ExternalLink } from "@/components/ui/external-link";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Switch } from "@/components/ui/switch/switch";
import { useThemeColor } from "@/hooks/use-theme-color";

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
  switchDisabled?: boolean;
  destructive?: boolean;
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
  switchDisabled,
  destructive,
}: SettingsRowProps) {
  const mutedFgColor = useThemeColor("muted-foreground");
  const accentFgColor = useThemeColor("accent-foreground");
  const dangerColor = useThemeColor("danger");
  const fgColor = useThemeColor("foreground");

  const hasSwitch = onSwitchChange != null;
  const isInteractive = !hasSwitch && !!(href || externalHref || onPress);

  const body = (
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
      {hasSwitch ? (
        <Switch
          value={switchValue}
          onValueChange={onSwitchChange}
          disabled={switchDisabled}
        />
      ) : rightLabel ? (
        <Text style={{ color: mutedFgColor, fontSize: 15 }} numberOfLines={1}>
          {rightLabel}
        </Text>
      ) : isInteractive ? (
        <IconSymbol name="chevron.right" size={16} color={mutedFgColor} />
      ) : null}
    </View>
  );

  if (externalHref) {
    return (
      <ExternalLink href={externalHref as Href & string} asChild>
        <HapticPressable className="active:opacity-60">{body}</HapticPressable>
      </ExternalLink>
    );
  }

  if (href) {
    return (
      <HapticPressable
        onPress={() => router.push(href)}
        className="active:opacity-60"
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
