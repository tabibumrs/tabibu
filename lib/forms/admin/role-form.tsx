import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useAdminStore } from "@/store/admin-store";
import type { FormValues } from "@/components/ui/dynamic-form";

const GROUPS = ["clinical", "nursing", "administrative", "finance", "diagnostics", "pharmacy", "system"];

/** Create (no context) or edit (`context.roleId`) a role. Privileges are
 * edited on the role's own screen. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.role",
    version: 1,
    label: "Role",
    presentation: "sheet",
    initialValues: (ctx) => {
      const role = useAdminStore.getState().roles.find((r) => String(r.id) === ctx.roleId);
      return role
        ? { name: role.name, group: role.role_group, description: role.description ?? "" }
        : {};
    },
    resolveFields: async () => [
      { key: "name", label: "Name", required: true, placeholder: "e.g. Triage Nurse" },
      {
        key: "group",
        label: "Group",
        type: "select",
        required: true,
        options: GROUPS.map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1) })),
      },
      { key: "description", label: "Description", type: "textarea" },
    ],
    submit: async (v, ctx) => {
      if (!v.name || !v.group) return { ok: false, error: "Name and group are required." };
      const body = { name: String(v.name), group: String(v.group), description: v.description ? String(v.description) : undefined };
      const store = useAdminStore.getState();
      const res = ctx.roleId ? await store.updateRole(Number(ctx.roleId), body) : await store.createRole(body);
      if (!res.ok) return res;
      toast.success(ctx.roleId ? "Role updated" : "Role created");
      return { ok: true, data: null };
    },
  }),
);
