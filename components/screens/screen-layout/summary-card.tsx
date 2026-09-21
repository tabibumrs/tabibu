import { View, Text, StyleSheet } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol/icon-symbol";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { SummaryCardConfig } from "@/types/screen-layout";

interface SummaryCardProps {
  card: SummaryCardConfig;
}

export function SummaryCard({ card }: SummaryCardProps) {
  const borderColor = useThemeColor("border");
  const cardBg = useThemeColor("card");
  const mutedColor = useThemeColor("muted-foreground");
  const mutedBg = useThemeColor("muted");
  const successColor = useThemeColor("success");
  const dangerColor = useThemeColor("danger");

  const changeColor =
    card.change == null || card.change === 0
      ? mutedColor
      : card.change > 0
        ? successColor
        : dangerColor;

  const changeLabel =
    card.change == null || card.change === 0
      ? null
      : `${card.change > 0 ? "+" : ""}${card.change}%`;

  return (
    <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
      <View style={styles.header}>
        {card.icon ? (
          <View style={[styles.iconCircle, { backgroundColor: mutedBg }]}>
            <IconSymbol name={card.icon as any} size={14} color={mutedColor} />
          </View>
        ) : (
          <View style={[styles.iconCirclePlaceholder, { backgroundColor: mutedBg }]} />
        )}
        <ThemedText
          type="default"
          style={[styles.title, { color: mutedColor }]}
          numberOfLines={1}
        >
          {card.title}
        </ThemedText>
      </View>

      <ThemedText type="title" style={styles.value} numberOfLines={1}>
        {typeof card.value === "number"
          ? card.value.toLocaleString()
          : card.value}
      </ThemedText>

      <View style={styles.footer}>
        {card.subtitle ? (
          <ThemedText
            type="default"
            style={[styles.subtitle, { color: mutedColor }]}
            numberOfLines={1}
          >
            {card.subtitle}
          </ThemedText>
        ) : (
          <View />
        )}
        {changeLabel ? (
          <Text style={[styles.change, { color: changeColor }]}>
            {changeLabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 16,
    gap: 6,
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCirclePlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  title: {
    fontSize: 12,
    flex: 1,
  },
  value: {
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 28,
    fontVariant: ["tabular-nums"],
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  subtitle: {
    fontSize: 11,
    flex: 1,
  },
  change: {
    fontSize: 12,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
