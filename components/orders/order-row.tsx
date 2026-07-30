import React from "react";
import { View, Text, Pressable } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/status-pill";
import { Button } from "@/components/ui/button";
import type { ClinicalOrder } from "@/store/orders-store";
import type { Patient } from "@/types/patients";
import { listName, waitSince } from "@/lib/format";

/** Next-step label depends on order kind + status (the generic `orders` spine). */
function advanceLabel(order: ClinicalOrder): string {
  if (order.status === "completed") return "Done";
  if (order.kind === "drug") return order.status === "ordered" ? "Dispense" : "Complete";
  return order.status === "ordered" ? "Start" : "Add results";
}

interface OrderRowProps {
  order: ClinicalOrder;
  patient?: Patient;
  onAdvance?: () => void;
  onPressPatient?: () => void;
}

export function OrderRow({ order, patient, onAdvance, onPressPatient }: OrderRowProps) {
  const done = order.status === "completed";
  const person = patient?.person;

  return (
    <Pressable
      onPress={onPressPatient}
      className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-accent"
    >
      <Text className="hidden w-24 font-mono text-[11px] text-muted-foreground md:flex">
        {order.orderNumber}
      </Text>

      <Avatar given={person?.given_name} family={person?.family_name} size={34} />

      <View className="flex-1 min-w-0">
        <Text className="font-semibold text-foreground" numberOfLines={1}>
          {order.name}
        </Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {listName(person?.given_name, person?.family_name)}
        </Text>
      </View>

      <View className="hidden w-20 md:flex">
        <StatusPill status={order.priority} size="sm" />
      </View>

      <View className="w-28 items-start">
        <StatusPill status={order.status} size="sm" />
      </View>

      <Text className="hidden w-14 text-xs text-muted-foreground md:flex">
        {waitSince(order.createdAt)}
      </Text>

      <Button
        size="sm"
        variant={done ? "secondary" : "default"}
        disabled={done}
        onPress={onAdvance}
        className="h-8 min-h-0 rounded-full px-3.5"
        textClassName="text-xs"
      >
        {advanceLabel(order)}
      </Button>
    </Pressable>
  );
}
