import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { WorkspacePanel } from "./workspace-panel";
import { DynamicForm, type FormValues } from "@/components/ui/dynamic-form";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { StatusPill } from "@/components/ui/status-pill";
import { orderFields } from "@/lib/forms/orders";
import { useOrdersStore, type OrderKind } from "@/store/orders-store";
import type { Priority } from "@/types/enums";

interface BasketItem {
  kind: OrderKind;
  name: string;
  priority: Priority;
  instructions?: string;
}

interface OrderBasketPanelProps {
  open: boolean;
  onClose: () => void;
  patientId: string;
}

export function OrderBasketPanel({ open, onClose, patientId }: OrderBasketPanelProps) {
  const addOrder = useOrdersStore((s) => s.addOrder);
  const [basket, setBasket] = useState<BasketItem[]>([]);
  const [adding, setAdding] = useState<OrderKind | null>(null);
  const [values, setValues] = useState<FormValues>({});

  const drugs = basket.filter((b) => b.kind === "drug");
  const labs = basket.filter((b) => b.kind === "lab");

  function startAdd(kind: OrderKind) {
    setAdding(kind);
    setValues({ priority: "not_urgent" });
  }

  function commitAdd() {
    if (!adding || !values.name) return;
    setBasket((b) => [
      ...b,
      {
        kind: adding,
        name: String(values.name),
        priority: (values.priority as Priority) || "not_urgent",
        instructions: values.instructions ? String(values.instructions) : undefined,
      },
    ]);
    setAdding(null);
    setValues({});
  }

  function removeItem(index: number) {
    setBasket((b) => b.filter((_, i) => i !== index));
  }

  function signAndClose() {
    basket.forEach((item) => addOrder(patientId, item.kind, item.name, item.priority));
    reset();
    onClose();
  }

  function reset() {
    setBasket([]);
    setAdding(null);
    setValues({});
  }

  // Inline render fn (not a nested component) so the add-form keeps focus while
  // typing — a nested component type would remount on every keystroke.
  const renderSection = (kind: OrderKind, label: string, icon: string) => {
    const items = kind === "drug" ? drugs : labs;
    const startIndex = (i: number) => basket.indexOf(items[i]);
    return (
      <View className="overflow-hidden rounded-xl border border-border border-continuous">
        <View className="flex-row items-center gap-2 border-b border-border bg-muted px-3 py-2.5">
          <IconSymbol name={icon as any} size={16} color="#7C3AED" />
          <Text className="flex-1 text-sm font-semibold tabular-nums text-foreground">{label} ({items.length})</Text>
          <Pressable onPress={() => startAdd(kind)} hitSlop={6} className="flex-row items-center gap-1">
            <Text className="text-sm font-semibold text-primary">Add</Text>
            <IconSymbol name="plus" size={14} color="#7C3AED" />
          </Pressable>
        </View>

        {items.map((item, i) => (
          <View key={`${item.name}-${i}`} className="flex-row items-center gap-2 border-b border-border px-3 py-2.5">
            <View className="flex-1">
              <Text className="text-sm font-medium text-foreground">{item.name}</Text>
              {item.instructions ? <Text className="text-xs text-muted-foreground">{item.instructions}</Text> : null}
            </View>
            <StatusPill status={item.priority} size="sm" />
            <Pressable onPress={() => removeItem(startIndex(i))} hitSlop={6}>
              <IconSymbol name="xmark" size={14} color="#9ca3af" />
            </Pressable>
          </View>
        ))}

        {adding === kind ? (
          <View className="gap-3 bg-accent/40 p-3">
            <DynamicForm fields={orderFields(kind)} values={values} onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />
            <View className="flex-row justify-end gap-2">
              <Button variant="ghost" size="sm" onPress={() => setAdding(null)} className="h-8 min-h-0 rounded-full px-3" textClassName="text-xs">
                Cancel
              </Button>
              <Button size="sm" disabled={!values.name} onPress={commitAdd} className="h-8 min-h-0 rounded-full px-4" textClassName="text-xs">
                Add to basket
              </Button>
            </View>
          </View>
        ) : (
          items.length === 0 && (
            <View className="px-3 py-3">
              <Text className="text-xs text-muted-foreground">No {label.toLowerCase()} yet.</Text>
            </View>
          )
        )}
      </View>
    );
  };

  return (
    <WorkspacePanel
      open={open}
      onClose={() => { reset(); onClose(); }}
      title="Order basket"
      footer={
        <View className="flex-row items-center justify-end gap-3 px-4 py-3">
          <Button variant="ghost" size="sm" onPress={() => { reset(); onClose(); }} className="h-10 min-h-0 rounded-full px-5" textClassName="text-sm">
            Cancel
          </Button>
          <Button size="sm" disabled={basket.length === 0} onPress={signAndClose} className="h-10 min-h-0 rounded-full px-6" textClassName="text-sm">
            Sign and close
          </Button>
        </View>
      }
    >
      {renderSection("drug", "Drug orders", "pills")}
      {renderSection("lab", "Lab orders", "testtube.2")}
    </WorkspacePanel>
  );
}
