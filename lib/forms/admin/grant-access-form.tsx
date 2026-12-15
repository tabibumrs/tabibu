import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useAdminStore } from "@/store/admin-store";
import type { FormValues } from "@/components/ui/dynamic-form";
import type { SelectOption } from "@/components/ui/select";

async function searchStaff(query: string): Promise<SelectOption[]> {
  const res = await useAdminStore.getState().fetchUsers({ query, per_page: 20 });
  if (!res.ok) return [];
  return res.data.data.map((u) => ({
    value: u.id,
    label: `${u.given_name} ${u.family_name} (@${u.username})`,
  }));
}

/** Let one staff member see a restricted record — `context.table` +
 * `context.id` name the record. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.grant-access",
    version: 1,
    label: "Grant access",
    presentation: "sheet",
    resolveFields: async () => [
      {
        key: "user_id",
        label: "Staff member",
        type: "async-select",
        required: true,
        placeholder: "Search staff…",
        onSearch: searchStaff,
      },
    ],
    submit: async (v, ctx) => {
      if (!ctx.table || !ctx.id || !v.user_id) return { ok: false, error: "Pick a staff member." };
      const res = await useAdminStore.getState().grantResourceAccess(ctx.table, ctx.id, String(v.user_id));
      if (!res.ok) return res;
      toast.success("Access granted");
      return { ok: true, data: null };
    },
  }),
);
