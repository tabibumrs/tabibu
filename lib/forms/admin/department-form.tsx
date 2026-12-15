import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { stripBlank } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import type { FormValues } from "@/components/ui/dynamic-form";

const GROUPS = ["clinical", "diagnostics", "support", "administrative"];

/** Create (no context) or edit (`context.departmentId`) a department. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.department",
    version: 1,
    label: "Department",
    initialValues: (ctx) => {
      const d = useReferenceStore.getState().departments.find((x) => String(x.id) === ctx.departmentId);
      return d
        ? {
            name: d.name,
            code: d.code,
            department_group: d.department_group,
            classification: d.classification ?? "",
            contact_phone: d.contact_phone ?? "",
            contact_email: d.contact_email ?? "",
            description: d.description ?? "",
            display_order: String(d.display_order ?? 0),
            is_active: d.is_active,
          }
        : { is_active: true };
    },
    resolveFields: async (ctx) => [
      { key: "name", label: "Name", half: true, required: true, placeholder: "e.g. Radiology" },
      { key: "code", label: "Code", half: true, required: true, placeholder: "e.g. RAD" },
      {
        key: "department_group",
        label: "Group",
        type: "select",
        half: true,
        required: true,
        options: GROUPS.map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1) })),
      },
      { key: "classification", label: "Classification", half: true, placeholder: "e.g. Imaging" },
      { key: "contact_phone", label: "Phone", type: "phone", half: true },
      { key: "contact_email", label: "Email", half: true, parser: "email" },
      { key: "display_order", label: "Display order", type: "number", half: true },
      ...(ctx.departmentId ? [{ key: "is_active", label: "Active", type: "boolean" as const, half: true }] : []),
      { key: "description", label: "Description", type: "textarea" },
    ],
    submit: async (v, ctx) => {
      if (!v.name || !v.code || !v.department_group) {
        return { ok: false, error: "Name, code and group are required." };
      }
      const body = stripBlank({
        name: v.name,
        code: v.code,
        department_group: v.department_group,
        classification: v.classification,
        contact_phone: v.contact_phone,
        contact_email: v.contact_email,
        description: v.description,
        display_order: v.display_order != null && v.display_order !== "" ? Number(v.display_order) : undefined,
      }) as Record<string, unknown>;
      const store = useAdminStore.getState();
      const res = ctx.departmentId
        ? await store.updateDepartment(Number(ctx.departmentId), { ...body, is_active: Boolean(v.is_active) })
        : await store.createDepartment(body);
      if (!res.ok) return res;
      toast.success(ctx.departmentId ? "Department updated" : "Department created");
      return { ok: true, data: null };
    },
  }),
);
