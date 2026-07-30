import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { View, Text } from "react-native";
import { useThemeColor } from "@/hooks/use-theme-color";

interface SettingsSectionProps {
  title?: string;
  /** Small caption below the card — e.g. an explainer for a set of toggles. */
  footer?: string;
  /** SettingsRow elements — dividers between them are inserted automatically. */
  children: ReactNode;
}

/** A titled, card-grouped list of SettingsRows — the standard section shape
 * every app/(tabs)/settings/ screen is built from. */
export function SettingsSection({
  title,
  footer,
  children,
}: SettingsSectionProps) {
  const mutedFgColor = useThemeColor("muted-foreground");
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View className="mb-6">
      {title ? (
        <Text
          className="mb-2 px-4 text-xs font-semibold uppercase tracking-wider"
          style={{ color: mutedFgColor }}
        >
          {title}
        </Text>
      ) : null}
      <View className="overflow-hidden rounded-2xl border border-border bg-card border-continuous">
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {row}
            {i < rows.length - 1 ? (
              <View
                className="border-t border-border"
                style={{ marginLeft: 60 }}
              />
            ) : null}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Text
          className="mt-2 px-4 text-xs leading-relaxed"
          style={{ color: mutedFgColor }}
        >
          {footer}
        </Text>
      ) : null}
    </View>
  );
}
