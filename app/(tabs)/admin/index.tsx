import { useEffect, useMemo } from "react";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import type { SummaryCardConfig } from "@/types/screen-layout";
import { ResourcesDashboard } from "@/components/admin/resources-dashboard";
import { RESOURCE_CARDS } from "@/components/admin/resource-cards";
import { UsersTab, userStatus } from "@/components/admin/users-tab";
import { RolesTab } from "@/components/admin/roles-tab";
import { DepartmentsTab } from "@/components/admin/departments-tab";
import { ReferenceTab } from "@/components/admin/reference-tab";
import { ConceptsTab } from "@/components/admin/concepts-tab";
import { usePrivilege } from "@/hooks/use-privilege";
import { forms } from "@/lib/forms/runtime";
import { coreParamsKey } from "@/lib/api/utils";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";

const ALL_USERS_KEY = coreParamsKey({ query: undefined });

/** Headline counts for the directory tabs, read live from what each tab
 * already loaded (no extra requests). */
function useUsersCards(): SummaryCardConfig[] {
  const entry = useAdminStore((s) => s.userLists[ALL_USERS_KEY]);
  const roles = useAdminStore((s) => s.roles);
  const departments = useReferenceStore((s) => s.departments);
  return useMemo(() => {
    const users = entry?.data ?? [];
    const total = entry?.options?.meta.total;
    const active = users.filter((u) => userStatus(u) === "active").length;
    const locked = users.filter((u) => userStatus(u) === "locked").length;
    return [
      { id: "users", title: "Staff accounts", value: total ?? "—", subtitle: `${active} active`, icon: "person.2.fill" },
      { id: "locked", title: "Locked out", value: entry ? locked : "—", subtitle: "Too many failed sign-ins", icon: "lock.fill", iconColor: locked ? "danger" : "success" },
      { id: "roles", title: "Roles", value: roles.filter((r) => !r.retired).length || "—", subtitle: "Configured", icon: "shield.fill", iconColor: "info" },
      { id: "departments", title: "Departments", value: departments.filter((d) => !d.retired).length || "—", subtitle: `${departments.filter((d) => d.is_active && !d.retired).length} active`, icon: "building.2", iconColor: "warning" },
    ];
  }, [entry, roles, departments]);
}

/**
 * Administration — staff accounts, roles and their privileges,
 * departments, reference data, the concept dictionary, and server health.
 * The module shows for any admin:* privilege; each tab (and its add
 * action) needs its own.
 */
export default function AdminScreen() {
  const canViewUsers = usePrivilege("admin:users:view");
  const canManageUsers = usePrivilege("admin:users:manage");
  const canViewRoles = usePrivilege("admin:roles:view");
  const canManageRoles = usePrivilege("admin:roles:manage");
  const canManageDepartments = usePrivilege("admin:departments:manage");
  const canEditVisitsRef = usePrivilege("visits:write");
  const canEditPersonsRef = usePrivilege("persons:write");
  const canViewGateway = usePrivilege("admin:concepts:view_gateway");
  const canSeedConcepts = usePrivilege("admin:concepts:seed");
  const canEditReference = canEditVisitsRef || canEditPersonsRef;
  const canViewConcepts = canViewGateway || canSeedConcepts;
  const canViewSystem = usePrivilege("admin:system:view");
  const directoryCards = useUsersCards();
  const loadUsers = useAdminStore((s) => s.loadUsers);
  const loadRoles = useAdminStore((s) => s.loadRoles);

  // The cards read the unfiltered users page and roles — load both once.
  useEffect(() => {
    if (canViewUsers) void loadUsers({ query: undefined, per_page: 24 });
    if (canViewRoles) void loadRoles();
  }, [canViewUsers, canViewRoles, loadUsers, loadRoles]);

  const tabs = [
    canViewUsers && { id: "users", label: "Users" },
    canViewRoles && { id: "roles", label: "Roles" },
    { id: "departments", label: "Departments" },
    canEditReference && { id: "reference", label: "Reference data" },
    canViewConcepts && { id: "concepts", label: "Concepts" },
    canViewSystem && { id: "resources", label: "Resources" },
  ].filter(Boolean) as { id: string; label: string }[];

  const config: ScreenLayoutConfig = {
    module: "admin",
    title: "Administration",
    subtitle: "Staff, roles, departments and the system",
    summaryCards: {
      users: directoryCards,
      roles: directoryCards,
      departments: directoryCards,
      ...(canViewSystem ? { resources: RESOURCE_CARDS } : {}),
    },
    tabs,
    actions: [
      canManageUsers && {
        label: "New staff account",
        icon: "person.badge.plus",
        primary: true,
        onPress: () => forms.open("admin.create-user"),
      },
      canManageRoles && { label: "New role", icon: "shield.fill", onPress: () => forms.open("admin.role") },
      canManageDepartments && { label: "New department", icon: "building.2", onPress: () => forms.open("admin.department") },
    ].filter(Boolean) as ScreenLayoutConfig["actions"],
  };

  // ScreenLayoutTabs only takes Tab elements, so privilege-gated tabs are
  // left out rather than rendered as null.
  const bodies: Record<string, React.ReactNode> = {
    users: <UsersTab />,
    roles: <RolesTab />,
    departments: <DepartmentsTab />,
    reference: <ReferenceTab />,
    concepts: <ConceptsTab />,
    resources: (
      <ScreenLayoutScrollView>
        <ResourcesDashboard />
      </ScreenLayoutScrollView>
    ),
  };

  return (
    <ScreenLayoutTabs config={config}>
      {tabs.map((t) => (
        <ScreenTabs.Tab key={t.id} name={t.id}>
          {bodies[t.id]}
        </ScreenTabs.Tab>
      ))}
    </ScreenLayoutTabs>
  );
}
