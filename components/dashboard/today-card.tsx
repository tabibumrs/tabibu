import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useDeepGradientColors } from "@/components/ui/avatar/avatar-gradient";

/** ISO-8601 week number. */
function weekNumber(date: Date): number {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/**
 * The dashboard's date card — today on the app's deep gradient, with the
 * day's two headline counts as chips (the "Today / Week 42" planner card).
 */
export function TodayCard({
  appointments,
  inQueue,
}: {
  appointments: number;
  inQueue: number;
}) {
  const colors = useDeepGradientColors();
  const now = new Date();

  return (
    <View className="h-44 overflow-hidden rounded-3xl border-continuous">
      <LinearGradient
        colors={colors}
        locations={[0, 0.6, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View className="flex-1 justify-between p-5">
        <View className="flex-row gap-2">
          <Chip label={`${appointments} appointments`} />
          <Chip label={`${inQueue} in queue`} />
        </View>
        <View className="flex-row items-end justify-between">
          <View>
            <Text className="text-base text-white/70">
              {now.toLocaleDateString("en-US", { weekday: "long" })}
            </Text>
            <Text className="text-2xl font-semibold text-white">
              Week {weekNumber(now)}
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-base text-white/70">
              {now.toLocaleDateString("en-US", { month: "short" })}
            </Text>
            <Text className="text-5xl font-semibold tabular-nums tracking-tight text-white">
              {now.getDate()}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function Chip({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-white/15 px-3 py-1">
      <Text className="text-xs font-medium text-white">{label}</Text>
    </View>
  );
}
