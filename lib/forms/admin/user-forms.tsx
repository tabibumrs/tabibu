import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions, stripBlank } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { UpdateUserRequest, UserWithPerson } from "@/types/admin";

function findUser(id: string | undefined): UserWithPerson | undefined {
  if (!id) return undefined;
  for (const entry of Object.values(useAdminStore.getState().userLists)) {
    const hit = entry.data.find((u) => u.id === id);
    if (hit) return hit;
  }
  return undefined;
}

async function accessFields(): Promise<FieldConfig[]> {
  const admin = useAdminStore.getState();
  if (!admin.roles.length) await admin.loadRoles();
  const roles = useAdminStore.getState().roles.filter((r) => !r.retired);
  const departments = useReferenceStore.getState().departments.filter((d) => d.is_active && !d.retired);
  return [
    {
      key: "role_id",
      label: "Role",
      type: "select",
      half: true,
      required: true,
      options: roles.map((r) => ({ label: r.name, value: String(r.id) })),
    },
    {
      key: "department_id",
      label: "Department",
      type: "select",
      half: true,
      options: departments.map((d) => ({ label: d.name, value: String(d.id) })),
    },
  ];
}

function personFields(): FieldConfig[] {
  const enums = useReferenceStore.getState().enums;
  return [
    { key: "given_name", label: "First name", half: true, required: true, parser: "name" },
    { key: "family_name", label: "Family name", half: true, required: true, parser: "name" },
    { key: "salutation", label: "Title", half: true, placeholder: "e.g. Dr, Nurse" },
    { key: "sex", label: "Sex", type: "select", half: true, required: true, options: enumOptions(enums.sex ?? []) },
    { key: "email", label: "Work email", half: true, required: true, parser: "email" },
    { key: "primary_phone", label: "Phone", type: "phone", half: true },
  ];
}

/** New staff account — the person record and the login in one go. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.create-user",
    version: 1,
    label: "New staff account",
    resolveFields: async () => [
      ...personFields(),
      { key: "username", label: "Username", half: true, required: true },
      { key: "password", label: "Temporary password", type: "password", half: true, required: true },
      ...(await accessFields()),
    ],
    submit: async (v) => {
      const store = useAdminStore.getState();
      const username = String(v.username ?? "").trim();
      if (!v.given_name || !v.family_name || !v.sex || !v.email || !username || !v.password || !v.role_id) {
        return { ok: false, error: "Fill in name, sex, email, username, password and role." };
      }
      if (!(await store.usernameAvailable(username))) {
        return { ok: false, error: `The username "${username}" is taken.` };
      }
      const res = await store.createUser({
        given_name: String(v.given_name),
        family_name: String(v.family_name),
        salutation: v.salutation ? String(v.salutation) : undefined,
        sex: String(v.sex),
        email: String(v.email),
        primary_phone: v.primary_phone ? String(v.primary_phone) : undefined,
        username,
        password: String(v.password),
        role_id: Number(v.role_id),
        department_id: v.department_id ? Number(v.department_id) : undefined,
      });
      if (!res.ok) return res;
      toast.success("Account created", { description: `${v.given_name} can sign in as ${username}.` });
      void store.loadUsers();
      return { ok: true, data: null };
    },
  }),
);

/** Edit a staff account — `context.userId`. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.edit-user",
    version: 1,
    label: "Edit account",
    presentation: "screen",
    initialValues: (ctx) => {
      const u = findUser(ctx.userId);
      return u
        ? {
            given_name: u.given_name,
            family_name: u.family_name,
            email: u.email ?? "",
            username: u.username,
            role_id: String(u.role_id),
            department_id: u.department_id ? String(u.department_id) : "",
          }
        : {};
    },
    resolveFields: async () => [
      { key: "given_name", label: "First name", half: true },
      { key: "family_name", label: "Family name", half: true },
      { key: "email", label: "Work email", half: true, parser: "email" },
      { key: "username", label: "Username", half: true },
      ...(await accessFields()),
    ],
    submit: async (v, ctx) => {
      if (!ctx.userId) return { ok: false, error: "Account not found." };
      const store = useAdminStore.getState();
      const res = await store.updateUser(
        ctx.userId,
        stripBlank({
          given_name: v.given_name,
          family_name: v.family_name,
          email: v.email,
          username: v.username,
          role_id: v.role_id ? Number(v.role_id) : undefined,
          department_id: v.department_id ? Number(v.department_id) : undefined,
        }) as UpdateUserRequest,
      );
      if (!res.ok) return res;
      toast.success("Account updated");
      void store.loadUsers();
      return { ok: true, data: null };
    },
  }),
);

/** Set a new password for someone — `context.userId`. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.reset-password",
    version: 1,
    label: "Reset password",
    presentation: "sheet",
    resolveFields: async () => [
      { key: "new_password", label: "New password", type: "password", required: true },
      { key: "confirm", label: "Confirm password", type: "password", required: true },
    ],
    submit: async (v, ctx) => {
      if (!ctx.userId) return { ok: false, error: "Account not found." };
      if (!v.new_password || String(v.new_password).length < 8) {
        return { ok: false, error: "Use at least 8 characters." };
      }
      if (v.new_password !== v.confirm) return { ok: false, error: "The passwords don't match." };
      const res = await useAdminStore.getState().resetPassword(ctx.userId, String(v.new_password));
      if (!res.ok) return res;
      toast.success("Password reset", { description: "Share it with them securely." });
      return { ok: true, data: null };
    },
  }),
);
