import { View, Text, StyleSheet } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol/icon-symbol";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { SummaryCardConfig } from "./types";

interface SummaryCardProps {
  card: SummaryCardConfig;
}

export function SummaryCard({ card }: SummaryCardProps) {
  const borderColor = useThemeColor({}, "border" as any);
  const cardBg = useThemeColor({}, "card" as any);

  const changeColor =
    card.change == null || card.change === 0
      ? "#6b7280"
      : card.change > 0
        ? "#22c55e"
        : "#ef4444";

  const changeLabel =
    card.change == null || card.change === 0
      ? null
      : `${card.change > 0 ? "+" : ""}${card.change}%`;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: cardBg ?? "#fff",
          borderColor: borderColor ?? "#e5e7eb",
        },
      ]}
    >
      <View style={styles.header}>
        {card.icon ? (
          <View style={styles.iconCircle}>
            <IconSymbol name={card.icon as any} size={14} color="#6b7280" />
          </View>
        ) : (
          <View style={styles.iconCirclePlaceholder} />
        )}
        <ThemedText type="default" style={styles.title} numberOfLines={1}>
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
          <ThemedText type="default" style={styles.subtitle} numberOfLines={1}>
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
    borderWidth: 1,
    padding: 16,
    gap: 6,
    flex: 1,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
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
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  iconCirclePlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
  },
  title: {
    fontSize: 12,
    color: "#6b7280",
    flex: 1,
  },
  value: {
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 28,
    color: "#000",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  subtitle: {
    fontSize: 11,
    color: "#9ca3af",
    flex: 1,
  },
  change: {
    fontSize: 12,
    fontWeight: "600",
  },
});
