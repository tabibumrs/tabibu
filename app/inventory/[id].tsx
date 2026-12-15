import { useReferenceStore } from "@/store/reference-store";
import { ImageGallery } from "@/components/ui/files";
import { usePrivilege } from "@/hooks/use-privilege";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  ScreenLayout,
  ScreenLayoutContent,
  type ScreenLayoutConfig,
} from "@/components/screens/screen-layout";
import {
  DataRow,
  DataInfoCard,
  type DataRowConfig,
} from "@/components/ui/data";
import { NotFound } from "@/components/shared/not-found";
import { forms } from "@/lib/forms/runtime";
import { useInventoryStore } from "@/store/inventory-store";
import type {
  InventoryItemWithStock,
  InventoryBatch,
  InventoryMovement,
} from "@/types/inventory";
import { withSheetHost } from "@/components/sheets/with-sheet-host";

const NOT_FOUND_CONFIG: ScreenLayoutConfig = {
  module: "inventory",
  title: "Item",
  showBack: true,
  ignoreSidebarInset: true,
};

const detailsConfig: DataRowConfig<InventoryItemWithStock> = {
  item_code: { label: "Item code" },
  department_id: { label: "Department" },
  category: { label: "Category", type: "badge" },
  unit_of_measure: { label: "Unit of measure" },
  reorder_level: { label: "Reorder level" },
  drug_id: { hidden: true },
  concept_id: { hidden: true },
  is_active: { label: "Active", type: "badge" },
  created_at: { label: "Created", type: "datetime" },
  id: { hidden: true },
  item_name: { hidden: true }, // shown in the header instead
  current_quantity: { hidden: true }, // shown large in the header instead
  updated_at: { hidden: true },
  retired: { hidden: true },
  batches: { hidden: true },
  recent_movements: { hidden: true },
};

const batchRowConfig: DataRowConfig<InventoryBatch> = {
  id: { hidden: true },
  inventory_item_id: { hidden: true },
  batch_number: { pinned: true, bold: true },
  quantity: { order: 1 },
  expiry_date: { type: "date", label: "Expires", order: 2 },
  created_at: { type: "date", label: "Received", order: 3 },
};

const movementRowConfig: DataRowConfig<InventoryMovement> = {
  id: { hidden: true },
  inventory_item_id: { hidden: true },
  batch_id: { hidden: true },
  department_id: { hidden: true },
  movement_type: { pinned: true, bold: true },
  quantity: { order: 1 },
  performed_by: { label: "By", order: 2 },
  notes: { label: "Notes", order: 3 },
  created_at: { type: "datetime", order: 4 },
};

function InventoryItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const getInventoryItem = useInventoryStore((s) => s.getInventoryItem);
  const [item, setItem] = useState<InventoryItemWithStock | null>(null);
  const [notFound, setNotFound] = useState(false);
  const canEdit = usePrivilege("inventory:write");
  const departments = useReferenceStore((s) => s.departments);

  useEffect(() => {
    if (!id) return;
    getInventoryItem(id).then((res) => {
      if (res.ok) setItem(res.data);
      else setNotFound(true);
    });
  }, [id, getInventoryItem]);

  if (notFound) {
    return (
      <ScreenLayout config={NOT_FOUND_CONFIG}>
        <NotFound title="Inventory item not found." />
      </ScreenLayout>
    );
  }

  const lowStock =
    item?.reorder_level != null && item.current_quantity <= item.reorder_level;

  const config: ScreenLayoutConfig = {
    module: "inventory",
    title: item?.item_name ?? "Item",
    subtitle: item
      ? `${item.current_quantity}${item.unit_of_measure ? " " + item.unit_of_measure : ""} in stock${lowStock ? " — Low stock" : ""}`
      : undefined,
    showBack: true,
    ignoreSidebarInset: true,
    actions: item
      ? [
          {
            label: "Receive stock",
            icon: "tray.and.arrow.down",
            onPress: () => {
              forms.open("inventory.create-batch", {
                inventoryItemId: item.id,
              });
            },
          },
          {
            label: "Adjust stock",
            icon: "slider.horizontal.3",
            onPress: () => {
              forms.open("inventory.adjust-stock", {
                inventoryItemId: item.id,
              });
            },
          },
        ]
      : undefined,
  };

  return (
    <ScreenLayout config={config}>
      <ScreenLayoutContent>
        {item ? (
          <View className="gap-3 pt-2">
            <View className="gap-3 rounded-2xl bg-card p-5">
              <Text className="text-lg font-semibold text-foreground">
                Photos
              </Text>
              <ImageGallery
                table="inventory_items"
                id={item.id}
                editable={canEdit}
                emptyText="No photos of this item yet."
              />
            </View>
            <DataInfoCard
              title="Details"
              data={{
                ...item,
                department_id: (departments.find((d) => d.id === item.department_id)?.name ??
                  item.department_id) as unknown as number,
              }}
              config={detailsConfig}
            />
            {item.batches.length > 0 ? (
              <View className="gap-2 rounded-2xl bg-card p-5">
                <Text className="text-lg font-semibold text-foreground">
                  Batches
                </Text>
                <View className="gap-1">
                  {item.batches.map((b) => (
                    <DataRow<InventoryBatch>
                      key={b.id}
                      id={b.id}
                      data={b}
                      config={batchRowConfig}
                    />
                  ))}
                </View>
              </View>
            ) : null}
            {item.recent_movements.length > 0 ? (
              <View className="gap-2 rounded-2xl bg-card p-5">
                <Text className="text-lg font-semibold text-foreground">
                  Recent movements
                </Text>
                <View className="gap-1">
                  {item.recent_movements.map((m) => (
                    <DataRow<InventoryMovement>
                      key={m.id}
                      id={m.id}
                      data={m}
                      config={movementRowConfig}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScreenLayoutContent>
    </ScreenLayout>
  );
}

export default withSheetHost(InventoryItemDetailScreen);
