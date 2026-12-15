import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { Price } from "@/components/ui/price";
import { StatusPill } from "@/components/ui/status-pill";

export interface DetailHeroProps {
  /** An Avatar, an icon disc, a logo — centred above the title. */
  media?: ReactNode;
  /** Who/what this is about — a patient's name, "Money added via…". */
  title?: string;
  /** Pressing the media/title (e.g. push the patient screen). */
  onTitlePress?: () => void;
  /** The headline figure: an amount (rendered through Price) or text. */
  amount?: number;
  currency?: string;
  /** "+", "−" before the amount. */
  amountPrefix?: string;
  value?: string;
  /** Muted line under the figure — the date. */
  caption?: string;
  /** Raw enum value, rendered as a StatusPill. */
  status?: string;
  /** Chips or a short note under everything. */
  children?: ReactNode;
}

/**
 * DetailHero — the centred head of a record's detail sheet or screen
 * (Revolut's transaction header): media, who it's about, the big figure,
 * the date, the status. No card and no title bar — the figure is the
 * headline; identifiers like a bill number belong in the rows below.
 */
export function DetailHero({
  media,
  title,
  onTitlePress,
  amount,
  currency,
  amountPrefix,
  value,
  caption,
  status,
  children,
}: DetailHeroProps) {
  const head =
    media || title ? (
      <View className="items-center gap-3">
        {media}
        {title ? (
          <Text
            className="text-center text-lg font-medium text-foreground"
            numberOfLines={2}
          >
            {title}
          </Text>
        ) : null}
      </View>
    ) : null;

  return (
    <View className="items-center gap-1.5 px-4 pb-2 pt-1">
      {head && onTitlePress ? (
        <HapticPressable
          onPress={onTitlePress}
          accessibilityRole="button"
          accessibilityLabel={title}
          className="active:opacity-60"
        >
          {head}
        </HapticPressable>
      ) : (
        head
      )}
      {amount != null ? (
        <Price
          amount={amount}
          currency={currency}
          prefix={amountPrefix}
          textClassName="text-5xl font-bold tracking-tight tabular-nums"
        />
      ) : value ? (
        <Text className="text-5xl font-bold tracking-tight text-foreground">
          {value}
        </Text>
      ) : null}
      {caption ? (
        <Text className="text-base text-foreground/80">{caption}</Text>
      ) : null}
      {status ? <StatusPill status={status} className="mt-1" /> : null}
      {children}
    </View>
  );
}
