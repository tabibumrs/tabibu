import { Children, isValidElement, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { ExternalLink } from "@/components/ui/external-link";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Switch } from "@/components/ui/switch";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/utils";

type IconName = React.ComponentProps<typeof IconSymbol>["name"];

/**
 * ListGroup — one rounded surface holding a run of ListRows (Revolut's
 * grouped lists: settings, payment methods, account rows). Rows are never
 * separated by lines; the group's own radius and each row's padding do the
 * grouping. An optional sentence-case title sits above it, an optional
 * caption below.
 */
export function ListGroup({
  title,
  hint,
  footer,
  children,
  className,
}: {
  title?: string;
  /** Renders an ⓘ after the title; pressing it calls this. */
  hint?: () => void;
  footer?: string;
  children: ReactNode;
  className?: string;
}) {
  const muted = useThemeColor("muted-foreground");
  const rows = Children.toArray(children).filter(isValidElement);
  if (rows.length === 0) return null;
  return (
    <View className={cn("gap-2", className)}>
      {title ? (
        <View className="flex-row items-center gap-1.5 px-1">
          <Text className="text-lg font-semibold text-foreground">{title}</Text>
          {hint ? (
            <HapticPressable
              onPress={hint}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`About ${title}`}
            >
              <IconSymbol name="info.circle" size={18} color={muted} />
            </HapticPressable>
          ) : null}
        </View>
      ) : null}
      <View className="overflow-hidden rounded-3xl bg-card py-1 border-continuous">
        {rows}
      </View>
      {footer ? (
        <Text className="px-1 text-xs leading-relaxed text-muted-foreground">
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export interface ListRowProps {
  /** SF Symbol — a plain glyph by default (settings rows); see `iconVariant`. */
  icon?: IconName | string;
  /** `badge` puts the glyph in a muted circle — for entity/category rows
   * (payment methods, accounts), not for settings. @default "plain" */
  iconVariant?: "plain" | "badge";
  /** Tint for the glyph. @default foreground (danger when `destructive`) */
  iconColor?: string;
  /** Anything else in the leading slot — an avatar, a flag, a card image. */
  media?: ReactNode;
  title: string;
  /** Wraps — never truncated to one line. */
  subtitle?: string;
  /** Static trailing text (a version, a count, an amount). */
  value?: ReactNode;
  /** Trailing node in place of `value` — an ⓘ button, a status pill. */
  accessory?: ReactNode;
  /** Internal route — pressing the row pushes it. */
  href?: Href;
  /** External URL — opened via ExternalLink, with an outward arrow. */
  externalHref?: string;
  onPress?: () => void;
  /** Presence turns the row into a toggle — only the switch is pressable. */
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  /** Children reveal under the row on press, on an inset surface inside
   * the group (Revolut's expandable brokerage row). */
  expandable?: boolean;
  defaultExpanded?: boolean;
  children?: ReactNode;
  /** Tinted surface + ring — the chosen option in a list of choices. */
  selected?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  /** Hide the trailing chevron of a pressable row. */
  hideChevron?: boolean;
}

/**
 * ListRow — the one row shape every list in the app shares: settings,
 * sheet navigation ("Get help ›"), dashboard links, choices. Leading glyph
 * or media, a title with a wrapping subtitle, and one trailing element —
 * a value, a switch, a chevron, an accessory, or an expand chevron.
 */
export function ListRow({
  icon,
  iconVariant = "plain",
  iconColor,
  media,
  title,
  subtitle,
  value,
  accessory,
  href,
  externalHref,
  onPress,
  switchValue,
  onSwitchChange,
  expandable,
  defaultExpanded = false,
  children,
  selected,
  destructive,
  disabled,
  hideChevron,
}: ListRowProps) {
  const fg = useThemeColor("foreground");
  const muted = useThemeColor("muted-foreground");
  const danger = useThemeColor("danger");
  const [expanded, setExpanded] = useState(defaultExpanded);

  const hasSwitch = onSwitchChange != null;
  const pressable =
    !hasSwitch && !disabled && !!(href || externalHref || onPress || expandable);
  const glyphColor = iconColor ?? (destructive ? danger : fg);

  const leading = media ? (
    <View className="items-center justify-center">{media}</View>
  ) : icon ? (
    iconVariant === "badge" ? (
      <View className="h-11 w-11 items-center justify-center rounded-full bg-muted">
        <IconSymbol name={icon as IconName} size={20} color={glyphColor} />
      </View>
    ) : (
      <View className="w-7 items-center">
        <IconSymbol name={icon as IconName} size={22} color={glyphColor} />
      </View>
    )
  ) : null;

  let trailing: ReactNode = null;
  if (hasSwitch) {
    trailing = (
      <Switch
        value={!!switchValue}
        onValueChange={onSwitchChange}
        disabled={disabled}
      />
    );
  } else if (accessory != null) {
    trailing = accessory;
  } else if (value != null) {
    trailing =
      typeof value === "string" || typeof value === "number" ? (
        <Text className="text-base tabular-nums text-foreground" numberOfLines={1}>
          {value}
        </Text>
      ) : (
        value
      );
  } else if (expandable) {
    trailing = (
      <IconSymbol
        name={expanded ? "chevron.up" : "chevron.down"}
        size={16}
        color={muted}
      />
    );
  } else if (pressable && !hideChevron) {
    trailing = (
      <IconSymbol
        name={externalHref ? "arrow.up.right" : "chevron.right"}
        size={16}
        color={muted}
      />
    );
  }

  const body = (
    <View
      className={cn(
        "min-h-14 flex-row gap-4 px-4 py-3.5",
        // A wrapping subtitle keeps the switch beside the title, not centred
        // on the whole block (Revolut's "Proactive insights").
        hasSwitch && subtitle ? "items-start" : "items-center",
        selected && "mx-1 rounded-2xl bg-accent border border-primary/30",
        disabled && "opacity-50",
      )}
    >
      {leading}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          className={cn(
            "text-base font-medium",
            destructive ? "text-danger" : "text-foreground",
          )}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-sm text-muted-foreground">{subtitle}</Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );

  const handlePress = () => {
    if (expandable) setExpanded((e) => !e);
    if (href) router.push(href);
    onPress?.();
  };

  const row = !pressable ? (
    body
  ) : externalHref ? (
    <ExternalLink href={externalHref as Href & string} asChild>
      <HapticPressable
        className="active:opacity-60"
        accessibilityRole="link"
        accessibilityLabel={title}
      >
        {body}
      </HapticPressable>
    </ExternalLink>
  ) : (
    <HapticPressable
      onPress={handlePress}
      className="active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={expandable ? { expanded } : undefined}
    >
      {body}
    </HapticPressable>
  );

  if (!expandable) return row;
  return (
    <View>
      {row}
      {expanded && children ? (
        <View className="mx-1 mb-1 rounded-2xl bg-muted/60 py-1 border-continuous">
          {children}
        </View>
      ) : null}
    </View>
  );
}
