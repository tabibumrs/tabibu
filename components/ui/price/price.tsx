import React from "react";
import { View, Text } from "react-native";
import { cn } from "@/lib/utils";
import { useReferenceStore } from "@/store/reference-store";

/** Fallback when the installation record hasn't loaded yet (first paint,
 * before reference-store's fetchAll resolves) or its currency_code is
 * unset — matches this component's own pre-installation-currency default,
 * so an unconfigured install looks exactly as it did before this existed. */
const FALLBACK_CURRENCY = "USD";

export interface PriceProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  amount: number;
  /** ISO 4217 code. Defaults to the installation's own currency_code
   * (store/reference-store.ts, fetched alongside enums at startup) — pass
   * explicitly only to override that for one specific amount. */
  currency?: string;
  locale?: string;
  strikethrough?: boolean;
  prefix?: string;
  textClassName?: string;
}

export function Price({
  className,
  amount,
  currency,
  locale = "en-US",
  strikethrough,
  prefix,
  textClassName,
  ...props
}: PriceProps) {
  const installationCurrency = useReferenceStore(
    (s) => s.installation?.currency_code,
  );
  const formatted = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency ?? installationCurrency ?? FALLBACK_CURRENCY,
  }).format(amount);

  return (
    <View className={cn("flex-row items-baseline", className)} {...props}>
      {prefix && (
        <Text
          className={cn("text-sm text-muted-foreground me-1", textClassName)}
        >
          {prefix}
        </Text>
      )}
      <Text
        className={cn(
          "text-lg font-semibold tabular-nums text-foreground",
          strikethrough && "line-through text-muted-foreground",
          textClassName,
        )}
      >
        {formatted}
      </Text>
    </View>
  );
}
