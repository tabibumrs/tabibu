import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type {
  CreateUserWithPersonRequest,
  Department,
  DepartmentRequest,
  Installation,
  PrivilegeCatalog,
  Role,
  RoleRequest,
  UpdateInstallationRequest,
  UpdateUserRequest,
  User,
  UserWithPerson,
} from "@/types/admin";
export type { HttpClient } from "./http-client";

/** GET /admin/users — `params` is a bare `QueryParams` bag, same convention
 * as `lib/api/patients.ts`'s own `listPatients`. The response rows are
 * actually `UserWithPerson` (User + given_name/family_name/email) on the Go
 * side, but nothing here needs those extra fields yet — typed as the plain
 * `User` shape already declared in types/admin.ts. */
export async function listUsers(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<UserWithPerson>> {
  return client.get("/v1/admin/users", { params });
}

/** POST /admin/users/full — a staff member's person record and account in one. */
export async function createUserWithPerson(
  client: HttpClient,
  body: CreateUserWithPersonRequest,
): Promise<User> {
  return client.post("/v1/admin/users/full", body);
}

/** PUT /account/:id — admins may change role/department/email; self-edits can't. */
export async function updateUser(
  client: HttpClient,
  id: string,
  body: UpdateUserRequest,
): Promise<{ user: User }> {
  return client.put(`/v1/account/${id}`, body);
}

export async function setUserActive(client: HttpClient, id: string, active: boolean): Promise<void> {
  await client.put(`/v1/admin/users/${id}/active`, { active });
}

export async function unlockUser(client: HttpClient, id: string): Promise<void> {
  await client.post(`/v1/admin/users/${id}/unlock`);
}

export async function retireUser(client: HttpClient, id: string, reason?: string): Promise<void> {
  await client.delete(`/v1/admin/users/${id}`, { params: { reason } });
}

/** POST /account/:id/reset-password — an admin resetting someone else's
 * password omits current_password. */
export async function resetPassword(
  client: HttpClient,
  id: string,
  body: { current_password?: string; new_password: string },
): Promise<void> {
  await client.post(`/v1/account/${id}/reset-password`, body);
}

export async function usernameAvailable(client: HttpClient, username: string): Promise<boolean> {
  const res = await client.get<{ available: boolean }>("/v1/account/username-available", {
    params: { username },
  });
  return res.available;
}

export async function emailAvailable(client: HttpClient, email: string): Promise<boolean> {
  const res = await client.get<{ available: boolean }>("/v1/account/email-available", {
    params: { email },
  });
  return res.available;
}

// ── Roles & privileges ──

export async function listRoles(client: HttpClient, params?: QueryParams): Promise<ListResponse<Role>> {
  return client.get("/v1/admin/roles", { params });
}

export async function createRole(client: HttpClient, body: RoleRequest): Promise<Role> {
  return client.post("/v1/admin/roles", body);
}

export async function updateRole(client: HttpClient, id: number, body: RoleRequest): Promise<Role> {
  return client.put(`/v1/admin/roles/${id}`, body);
}

export async function retireRole(client: HttpClient, id: number, reason?: string): Promise<void> {
  await client.delete(`/v1/admin/roles/${id}`, { params: { reason } });
}

export async function listRolePrivileges(client: HttpClient, id: number): Promise<string[]> {
  const res = await client.get<string[] | null>(`/v1/admin/roles/${id}/privileges`);
  return res ?? [];
}

export async function privilegeCatalog(client: HttpClient): Promise<PrivilegeCatalog> {
  return client.get("/v1/admin/privileges");
}

export async function grantPrivileges(
  client: HttpClient,
  id: number,
  body: { privileges?: string[]; policy?: string },
): Promise<void> {
  await client.post(`/v1/admin/roles/${id}/privileges`, body);
}

export async function revokePrivileges(
  client: HttpClient,
  id: number,
  body: { privileges?: string[]; policy?: string },
): Promise<void> {
  await client.post(`/v1/admin/roles/${id}/privileges/revoke`, body);
}

// ── Departments & installation ──

export async function listDepartments(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Department>> {
  return client.get("/v1/admin/departments", { params });
}

export async function createDepartment(client: HttpClient, body: DepartmentRequest): Promise<Department> {
  return client.post("/v1/admin/departments", body);
}

export async function updateDepartment(
  client: HttpClient,
  id: number,
  body: DepartmentRequest,
): Promise<Department> {
  return client.put(`/v1/admin/departments/${id}`, body);
}

export async function retireDepartment(client: HttpClient, id: number): Promise<void> {
  await client.delete(`/v1/admin/departments/${id}`);
}

export async function updateInstallation(
  client: HttpClient,
  body: UpdateInstallationRequest,
): Promise<Installation> {
  return client.put("/v1/admin/installation", body);
}

// ── Record-level access ──

export async function restrictResource(client: HttpClient, table: string, id: string): Promise<void> {
  await client.post(`/v1/admin/resources/${table}/${id}/restrict`);
}

export async function unrestrictResource(client: HttpClient, table: string, id: string): Promise<void> {
  await client.delete(`/v1/admin/resources/${table}/${id}/restrict`);
}

export async function grantResourceAccess(
  client: HttpClient,
  table: string,
  id: string,
  userId: string,
): Promise<void> {
  await client.post(`/v1/admin/resources/${table}/${id}/access-grants`, { user_id: userId });
}
