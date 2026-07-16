import React from "react";
import { View, Text, Pressable } from "react-native";
import { StatusPill } from "@/components/ui/status-pill";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Avatar } from "@/components/ui/avatar";
import {
  Accordion,
  AccordionItem,
  useAccordionItem,
} from "@/components/ui/accordion/accordion";
import type { ClinicalOrder } from "@/store/orders-store";
import type { ClinicPatient } from "@/store/patients-store";
import { ageFromBirthdate, listName } from "@/lib/format";

function pickLabel(order: ClinicalOrder): string {
  if (order.kind === "drug")
    return order.status === "ordered" ? "Dispense" : "Complete";
  return order.status === "ordered" ? "Pick lab request" : "Add results";
}

function timeLabel(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const t = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return sameDay
    ? `Today, ${t}`
    : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${t}`;
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View className="flex-row items-center justify-between border-b border-border py-2.5">
      <Text className="text-sm font-semibold text-muted-foreground">
        {label}
      </Text>
      <View className="flex-1 items-end">{children}</View>
    </View>
  );
}

interface OrderTriggerProps {
  order: ClinicalOrder;
  patient?: ClinicPatient;
  age?: number;
}

function OrderTrigger({ order, patient, age }: OrderTriggerProps) {
  const { isExpanded } = useAccordionItem();
  return (
    <>
      <IconSymbol
        name={isExpanded ? "chevron.down" : "chevron.right"}
        size={14}
        color="#9ca3af"
      />
      <Avatar
        given={patient?.givenName}
        family={patient?.familyName}
        size={34}
      />
      <View className="flex-1 min-w-0">
        <Text className="font-semibold text-foreground" numberOfLines={1}>
          {listName(patient?.givenName, patient?.familyName)}
        </Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {order.name}
        </Text>
      </View>
      <View className="hidden w-16 md:flex">
        <Text className="text-sm text-muted-foreground">
          {age != null ? `${age}y` : "—"}
        </Text>
      </View>
      <View className="w-28 items-start">
        <StatusPill status={order.status} size="sm" />
      </View>
    </>
  );
}

interface OrderAccordionProps {
  order: ClinicalOrder;
  patient?: ClinicPatient;
  onAdvance?: () => void;
  onReject?: () => void;
}

export function OrderAccordion({
  order,
  patient,
  onAdvance,
  onReject,
}: OrderAccordionProps) {
  const age = ageFromBirthdate(patient?.birthdate);
  const terminal = order.status === "completed" || order.status === "cancelled";

  return (
    <Accordion>
      <AccordionItem
        value={order.orderNumber}
        triggerClassName="gap-3 px-4 py-3 active:bg-accent"
        contentClassName="bg-muted/40 pt-1"
        trigger={
          <OrderTrigger order={order} patient={patient} age={age ?? 0} />
        }
      >
        <View className="rounded-xl border border-border bg-card p-4">
          <DetailRow label="Urgency">
            <StatusPill status={order.priority} size="sm" />
          </DetailRow>
          <DetailRow label="Test ordered">
            <Text className="text-sm text-foreground">{order.name}</Text>
          </DetailRow>
          <DetailRow label="Status">
            <StatusPill status={order.status} size="sm" />
          </DetailRow>
          <DetailRow label="Order number">
            <Text className="font-mono text-sm text-foreground">
              {order.orderNumber}
            </Text>
          </DetailRow>
          <DetailRow label="Order date">
            <Text className="text-sm text-foreground">
              {timeLabel(order.createdAt)}
            </Text>
          </DetailRow>
          <DetailRow label="Ordered by">
            <Text className="text-sm text-foreground">admin · Super User</Text>
          </DetailRow>
          <View className="flex-row items-center justify-between py-2.5">
            <Text className="text-sm font-semibold text-muted-foreground">
              Instructions
            </Text>
            <Text className="flex-1 pl-4 text-right text-sm text-foreground">
              {order.instructions ?? "No instructions are provided."}
            </Text>
          </View>

          {!terminal && (
            <View className="mt-2 flex-row items-center justify-end gap-4">
              <Pressable onPress={onReject} hitSlop={6}>
                <Text className="text-sm font-semibold text-danger">
                  Reject lab request
                </Text>
              </Pressable>
              <Button
                size="sm"
                onPress={onAdvance}
                className="h-9 min-h-0 rounded-full px-4"
                textClassName="text-sm"
              >
                {pickLabel(order)}
              </Button>
            </View>
          )}
        </View>
      </AccordionItem>
    </Accordion>
  );
}
