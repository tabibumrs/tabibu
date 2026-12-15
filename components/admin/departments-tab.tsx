import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { DataRow, type DataRowConfig } from "@/components/ui/data";
import { toast } from "@/components/ui/toast";
import { usePrivilege } from "@/hooks/use-privilege";
import { forms } from "@/lib/forms/runtime";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";

interface DepartmentRowView {
  id: string;
  name: string;
  code: string;
  group: string;
  contact?: string;
  status: string;
}

const config: DataRowConfig<DepartmentRowView> = {
  id: { hidden: true },
  name: { pinned: true, bold: true },
  code: { pinned: true },
  group: { type: "badge", label: "Group", order: 1 },
  contact: { label: "Contact", order: 2 },
  status: { type: "status", order: 3 },
};

/** Admin → Departments — the hospital's departments (they drive which
 * modules show, who sees what queue, where orders route). */
export function DepartmentsTab() {
  const departments = useReferenceStore((s) => s.departments);
  const canManage = usePrivilege("admin:departments:manage");
  const live = departments
    .filter((d) => !d.retired)
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0) || a.name.localeCompare(b.name));

  async function retire(id: number, name: string) {
    const res = await useAdminStore.getState().retireDepartment(id);
    if (!res.ok) toast.error("Couldn't retire the department", { description: res.error });
    else toast.success(`${name} retired`);
  }

  return (
    <ScreenLayoutScrollView>
      <View className="gap-1 pb-8 pt-2">
        {live.length === 0 ? (
          <Text className="py-6 text-center text-sm text-muted-foreground">No departments yet.</Text>
        ) : (
          live.map((d) => (
            <DataRow<DepartmentRowView>
              key={d.id}
              id={String(d.id)}
              data={{
                id: String(d.id),
                name: d.name,
                code: d.code,
                group: d.department_group,
                contact: d.contact_phone ?? d.contact_email,
                status: d.is_active ? "active" : "inactive",
              }}
              config={config}
              onPress={canManage ? () => forms.open("admin.department", { departmentId: String(d.id) }) : undefined}
              actions={
                canManage
                  ? [
                      { label: "Edit", icon: "pencil", primary: true, onPress: () => forms.open("admin.department", { departmentId: String(d.id) }) },
                      { label: "Retire", icon: "trash", onPress: () => void retire(d.id, d.name) },
                    ]
                  : undefined
              }
            />
          ))
        )}
      </View>
    </ScreenLayoutScrollView>
  );
}
