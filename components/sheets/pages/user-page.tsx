import { View } from "react-native";
import { DetailHero } from "@/components/ui/detail-hero";
import { DynamicForm } from "@/components/ui/dynamic-form";
import { AvatarPicker } from "@/components/ui/files";
import { Avatar } from "@/components/ui/avatar";
import { toast } from "@/components/ui/toast";
import { userStatus } from "@/components/admin/users-tab";
import { usePrivilege } from "@/hooks/use-privilege";
import { forms } from "@/lib/forms/runtime";
import { nav } from "@/lib/navigation";
import { registerSheet, type SheetPageProps } from "@/lib/sheets/registry";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import type { UserWithPerson } from "@/types/admin";
import { useSheetChrome } from "../sheet-context";

function useUser(id?: string): UserWithPerson | undefined {
  return useAdminStore((s) => {
    for (const entry of Object.values(s.userLists)) {
      const hit = entry.data.find((u) => u.id === id);
      if (hit) return hit;
    }
    return undefined;
  });
}

/**
 * A staff account in the global sheet — Admin → Users' tap target. Edit is
 * the one primary action; reset password, (de)activate, unlock and retire
 * sit in the menu. The photo is the person's avatar (files store).
 */
function UserSheetPage({ params }: SheetPageProps<{ userId?: string }>) {
  const user = useUser(params.userId);
  const roles = useAdminStore((s) => s.roles);
  const departments = useReferenceStore((s) => s.departments);
  const canManage = usePrivilege("admin:users:manage");
  const canEditPhoto = usePrivilege("persons:write");

  async function act(label: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    const res = await fn();
    if (!res.ok) toast.error(`Couldn't ${label.toLowerCase()}`, { description: res.error });
    else toast.success(label);
    void useAdminStore.getState().loadUsers();
  }

  const store = useAdminStore.getState();
  const status = user ? userStatus(user) : "active";

  useSheetChrome({
    actions:
      user && canManage
        ? [
            {
              key: "edit",
              label: "Edit",
              icon: "pencil",
              primary: true,
              onPress: () => forms.open("admin.edit-user", { userId: user.id }),
            },
          ]
        : undefined,
    menu:
      user && canManage
        ? [
            { key: "reset", label: "Reset password", icon: "key", onSelect: () => forms.open("admin.reset-password", { userId: user.id }) },
            ...(status === "locked"
              ? [{ key: "unlock", label: "Unlock", icon: "lock.open" as const, onSelect: () => act("Account unlocked", () => store.unlockUser(user.id)) }]
              : []),
            {
              key: "active",
              label: user.is_active ? "Deactivate" : "Activate",
              icon: user.is_active ? ("pause.circle" as const) : ("play.circle" as const),
              onSelect: () =>
                act(user.is_active ? "Account deactivated" : "Account activated", () => store.setUserActive(user.id, !user.is_active)),
            },
            { key: "person", label: "Open person record", icon: "person.crop.circle", onSelect: () => nav.person(user.person_id) },
            ...(!user.retired
              ? [{ key: "retire", label: "Retire account", icon: "trash" as const, destructive: true, onSelect: () => act("Account retired", () => store.retireUser(user.id)) }]
              : []),
          ]
        : undefined,
  });

  if (!user) return <View className="h-40" />;

  const values = {
    username: user.username,
    email: user.email ?? "—",
    role: roles.find((r) => r.id === user.role_id)?.name ?? "—",
    department: departments.find((d) => d.id === user.department_id)?.name ?? "—",
    created: user.created_at,
    attempts: user.failed_login_attempts ?? 0,
  };

  return (
    <View className="gap-4 px-4 pb-6">
      <DetailHero
        media={
          canEditPhoto ? (
            <AvatarPicker
              table="persons"
              id={user.person_id}
              given={user.given_name}
              family={user.family_name}
              photoUrl={user.photo_url}
              size={88}
              onChange={() => void useAdminStore.getState().loadUsers()}
            />
          ) : (
            <Avatar given={user.given_name} family={user.family_name} photoUrl={user.photo_url} size={88} variant="people" />
          )
        }
        title={`${user.given_name} ${user.family_name}`}
        caption={values.role}
        status={status}
      />
      <DynamicForm
        readOnly
        values={values}
        fields={[
          { key: "username", label: "Username", section: "account", copyable: true },
          { key: "email", label: "Email", section: "account", copyable: true },
          { key: "role", label: "Role", section: "access" },
          { key: "department", label: "Department", section: "access" },
          { key: "created", label: "Created", section: "meta", format: "datetime" },
          { key: "attempts", label: "Failed sign-ins", section: "meta", format: "number" },
        ]}
      />
    </View>
  );
}

registerSheet({ id: "admin.user", Page: UserSheetPage });
