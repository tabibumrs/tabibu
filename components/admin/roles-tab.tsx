import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { DataRow, DataSkeletonRow, type DataRowConfig } from "@/components/ui/data";
import { forms } from "@/lib/forms/runtime";
import { nav } from "@/lib/navigation";
import { useAdminStore } from "@/store/admin-store";
import { usePrivilege } from "@/hooks/use-privilege";

interface RoleRowView {
  id: string;
  name: string;
  group: string;
  description?: string;
  privileges: string;
}

const config: DataRowConfig<RoleRowView> = {
  id: { hidden: true },
  name: { pinned: true, bold: true },
  description: { pinned: true },
  group: { type: "badge", label: "Group", order: 1 },
  privileges: { label: "Privileges", order: 2 },
};

/** Admin → Roles — each role with its group and privilege count; a row
 * opens the role's privilege editor. */
export function RolesTab() {
  const roles = useAdminStore((s) => s.roles);
  const loadRoles = useAdminStore((s) => s.loadRoles);
  const rolePrivileges = useAdminStore((s) => s.rolePrivileges);
  const canManage = usePrivilege("admin:roles:manage");
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(roles.length === 0);

  useEffect(() => {
    void loadRoles().finally(() => setLoading(false));
  }, [loadRoles]);
  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      roles.map(async (r) => {
        const res = await rolePrivileges(r.id);
        return [r.id, res.ok ? res.data.length : 0] as const;
      }),
    ).then((pairs) => !cancelled && setCounts(Object.fromEntries(pairs)));
    return () => {
      cancelled = true;
    };
  }, [roles, rolePrivileges]);

  return (
    <ScreenLayoutScrollView>
      <View className="gap-1 pb-8 pt-2">
        {loading ? (
          <>
            <DataSkeletonRow />
            <DataSkeletonRow />
          </>
        ) : roles.filter((r) => !r.retired).length === 0 ? (
          <Text className="py-6 text-center text-sm text-muted-foreground">No roles yet.</Text>
        ) : (
          roles
            .filter((r) => !r.retired)
            .map((r) => (
              <DataRow<RoleRowView>
                key={r.id}
                id={String(r.id)}
                data={{
                  id: String(r.id),
                  name: r.name,
                  group: r.role_group,
                  description: r.description,
                  privileges: counts[r.id] != null ? String(counts[r.id]) : "…",
                }}
                config={config}
                onPress={() => nav.role(r.id)}
                actions={
                  canManage
                    ? [
                        { label: "Privileges", icon: "checkmark.shield", primary: true, onPress: () => nav.role(r.id) },
                        { label: "Rename", icon: "pencil", onPress: () => forms.open("admin.role", { roleId: String(r.id) }) },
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
