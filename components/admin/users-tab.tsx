import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { Avatar } from "@/components/ui/avatar";
import { DataFooter, DataRow, DataSkeletonRow, type DataRowConfig } from "@/components/ui/data";
import { FilterStrip } from "@/components/ui/filter-strip";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { SearchField } from "@/components/ui/search-field";
import { StatusPill } from "@/components/ui/status-pill";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { coreParamsKey } from "@/lib/api/utils";
import { sheets } from "@/lib/sheets/runtime";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import type { UserWithPerson } from "@/types/admin";

const PER_PAGE = 24;

export function userStatus(u: UserWithPerson): "active" | "locked" | "inactive" | "retired" {
  if (u.retired) return "retired";
  if (u.locked_until && new Date(u.locked_until).getTime() > Date.now()) return "locked";
  return u.is_active ? "active" : "inactive";
}

interface UserRowView {
  id: string;
  avatar: { given?: string; family?: string; photoUrl?: string };
  name: string;
  username: string;
  role: string;
  department?: string;
  status: string;
}

const rowConfig: DataRowConfig<UserRowView> = {
  id: { hidden: true },
  avatar: { avatar: true },
  name: { pinned: true, bold: true },
  username: { pinned: true },
  role: { label: "Role", order: 1 },
  department: { label: "Department", order: 2 },
  status: { type: "status", order: 3 },
};

/**
 * Admin → Users. After docs/references/screens/user-list.jpg: a card grid
 * (avatar, name, role) with a List view toggle and search; a card opens
 * the account sheet (admin.user) where activation, unlock, reset password
 * and retire live.
 */
export function UsersTab() {
  const { md, lg } = useBreakpoint();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const roles = useAdminStore((s) => s.roles);
  const loadRoles = useAdminStore((s) => s.loadRoles);
  const loadUsers = useAdminStore((s) => s.loadUsers);
  const departments = useReferenceStore((s) => s.departments);

  const params = useMemo(() => ({ query: query.trim() || undefined }), [query]);
  const entry = useAdminStore((s) => s.userLists[coreParamsKey(params)]);
  const users = entry?.data ?? [];
  const [loading, setLoading] = useState(!entry);

  const load = useCallback(
    async (p = page) => {
      await loadUsers({ ...params, page: p, per_page: PER_PAGE });
      setLoading(false);
    },
    [loadUsers, params, page],
  );

  useEffect(() => {
    if (!roles.length) void loadRoles();
  }, [roles.length, loadRoles]);
  useEffect(() => {
    const t = setTimeout(() => void load(1), query ? 250 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const roleName = (id: number) => roles.find((r) => r.id === id)?.name ?? "—";
  const deptName = (id: number) => departments.find((d) => d.id === id)?.name;
  const open = (u: UserWithPerson) => sheets.open("admin.user", { userId: u.id });
  const columns = lg ? 4 : md ? 3 : 2;

  return (
    <ScreenLayoutScrollView>
      <View className="gap-3 pb-8 pt-2">
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <SearchField value={query} onChangeText={setQuery} placeholder="Search staff by name, username or email" />
          </View>
          <FilterStrip
            variant="segment"
            size="sm"
            options={[
              { value: "grid", label: "Grid" },
              { value: "list", label: "List" },
            ]}
            value={view}
            onChange={(v) => setView(v as "grid" | "list")}
            accessibilityLabel="Layout"
          />
        </View>

        {loading ? (
          <>
            <DataSkeletonRow />
            <DataSkeletonRow />
            <DataSkeletonRow />
          </>
        ) : users.length === 0 ? (
          <Text className="py-6 text-center text-sm text-muted-foreground">
            {query ? "No staff match that search." : "No staff accounts yet."}
          </Text>
        ) : view === "grid" ? (
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -6 }}>
            {users.map((u) => (
              <View key={u.id} style={{ width: `${100 / columns}%`, padding: 6 }}>
                <HapticPressable
                  onPress={() => open(u)}
                  accessibilityRole="button"
                  accessibilityLabel={`${u.given_name} ${u.family_name}, ${roleName(u.role_id)}`}
                  className="items-center gap-2 rounded-3xl bg-card px-3 pb-4 pt-5 active:opacity-80"
                  style={{ borderCurve: "continuous" }}
                >
                  <Avatar given={u.given_name} family={u.family_name} photoUrl={u.photo_url} size={md ? 72 : 60} variant="people" />
                  <View className="items-center gap-0.5">
                    <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
                      {u.given_name} {u.family_name}
                    </Text>
                    <Text className="text-sm text-muted-foreground" numberOfLines={1}>
                      {roleName(u.role_id)}
                    </Text>
                  </View>
                  {userStatus(u) !== "active" ? <StatusPill status={userStatus(u)} size="sm" /> : null}
                </HapticPressable>
              </View>
            ))}
          </View>
        ) : (
          <View className="gap-1">
            {users.map((u) => (
              <DataRow<UserRowView>
                key={u.id}
                id={u.id}
                data={{
                  id: u.id,
                  avatar: { given: u.given_name, family: u.family_name, photoUrl: u.photo_url },
                  name: `${u.given_name} ${u.family_name}`,
                  username: `@${u.username}`,
                  role: roleName(u.role_id),
                  department: deptName(u.department_id),
                  status: userStatus(u),
                }}
                config={rowConfig}
                onPress={() => open(u)}
              />
            ))}
          </View>
        )}

        <DataFooter
          meta={entry?.options?.meta}
          onPageChange={(p) => {
            setPage(p);
            void load(p);
          }}
        />
      </View>
    </ScreenLayoutScrollView>
  );
}
