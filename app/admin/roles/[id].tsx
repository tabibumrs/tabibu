import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ScreenLayout, ScreenLayoutContent, type ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { withSheetHost } from "@/components/sheets/with-sheet-host";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { DataSkeletonRow } from "@/components/ui/data";
import { toast } from "@/components/ui/toast";
import { usePrivilege } from "@/hooks/use-privilege";
import { formatLabel } from "@/lib/forms";
import { useAdminStore } from "@/store/admin-store";

/**
 * A role's privileges — every registered privilege grouped by module, each
 * a switch. Changes collect locally and "Save" sends only the diff (grant
 * the newly on, revoke the newly off). "Apply policy" grants a whole
 * built-in policy (Clinician, Receptionist…) in one go.
 */
function RolePrivilegesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const roleId = Number(id);
  const role = useAdminStore((s) => s.roles.find((r) => r.id === roleId));
  const catalog = useAdminStore((s) => s.catalog);
  const store = useAdminStore.getState();
  const canManage = usePrivilege("admin:roles:manage");
  const [held, setHeld] = useState<Set<string> | null>(null);
  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [res] = await Promise.all([
      useAdminStore.getState().rolePrivileges(roleId),
      useAdminStore.getState().catalog ? null : useAdminStore.getState().loadCatalog(),
      useAdminStore.getState().roles.length ? null : useAdminStore.getState().loadRoles(),
    ]);
    if (res.ok) {
      setHeld(new Set(res.data));
      setDraft(new Set(res.data));
    }
  }, [roleId]);
  useEffect(() => {
    void load();
  }, [load]);

  const grant = useMemo(() => [...draft].filter((p) => !held?.has(p)), [draft, held]);
  const revoke = useMemo(() => [...(held ?? [])].filter((p) => !draft.has(p)), [draft, held]);
  const dirty = grant.length + revoke.length > 0;

  const groups = useMemo(() => {
    const by = new Map<string, { privilege: string; description: string }[]>();
    for (const p of catalog?.privileges ?? []) by.set(p.module, [...(by.get(p.module) ?? []), p]);
    return [...by.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [catalog]);

  async function save() {
    setSaving(true);
    const res = await store.setRolePrivileges(roleId, grant, revoke);
    setSaving(false);
    if (!res.ok) return toast.error("Couldn't save privileges", { description: res.error });
    toast.success("Privileges saved", { description: `${grant.length} granted · ${revoke.length} revoked` });
    void load();
  }

  async function applyPolicy(name: string) {
    const res = await store.applyPolicy(roleId, name);
    if (!res.ok) return toast.error("Couldn't apply policy", { description: res.error });
    toast.success(`${name} applied`);
    void load();
  }

  const config: ScreenLayoutConfig = {
    module: "admin",
    title: role?.name ?? "Role",
    subtitle: held ? `${draft.size} privileges${dirty ? " · unsaved changes" : ""}` : undefined,
    showBack: true,
    ignoreSidebarInset: true,
    actions: canManage
      ? [
          { label: saving ? "Saving…" : "Save", icon: "checkmark", primary: true, disabled: !dirty || saving, onPress: save },
          { label: "Discard changes", icon: "arrow.uturn.backward", disabled: !dirty, onPress: () => setDraft(new Set(held ?? [])) },
          ...(catalog?.policies ?? []).map((p) => ({
            label: `Apply policy: ${p.name}`,
            icon: "checkmark.shield",
            onPress: () => void applyPolicy(p.name),
          })),
        ]
      : [],
  };

  return (
    <ScreenLayout config={config}>
      <ScreenLayoutContent>
        <View className="gap-3 pb-8 pt-2">
          {role?.description ? <Text className="text-sm text-muted-foreground">{role.description}</Text> : null}
          {!held || !catalog ? (
            <>
              <DataSkeletonRow />
              <DataSkeletonRow />
            </>
          ) : (
            groups.map(([module, privs]) => (
              <ListGroup key={module} title={formatLabel(module)}>
                {privs.map((p) => (
                  <ListRow
                    key={p.privilege}
                    title={p.description}
                    subtitle={p.privilege}
                    switchValue={draft.has(p.privilege)}
                    onSwitchChange={
                      canManage
                        ? (on) =>
                            setDraft((d) => {
                              const next = new Set(d);
                              if (on) next.add(p.privilege);
                              else next.delete(p.privilege);
                              return next;
                            })
                        : undefined
                    }
                  />
                ))}
              </ListGroup>
            ))
          )}
        </View>
      </ScreenLayoutContent>
    </ScreenLayout>
  );
}

export default withSheetHost(RolePrivilegesScreen);
