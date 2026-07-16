import type { HttpClient } from "./http-client";
import { Person } from "@/types/persons";
import { User } from "@/types/admin";

export type LoginResponse = {
  user: User;
  person: Person;
  token: string;
  is_super_admin: boolean;
  privileges: string[];
};

/** Shape returned by GET /v1/account/:id — same as LoginResponse minus the token. */
export type AccountResponse = Omit<LoginResponse, "token">;

/**
 * POST /v1/account/login. The backend now includes the JWT in the response
 * body so cross-origin clients (app.tabibu.org calling nairobihospital.com)
 * can store and replay it as a Bearer token — HttpOnly cookies are blocked by
 * browsers for cross-origin requests regardless of SameSite settings.
 */
export async function login(
  client: HttpClient,
  username: string,
  password: string,
): Promise<LoginResponse> {
  return client.post<LoginResponse>(
    "/v1/account/login",
    { username, password },
    { retry: { retries: 1, delay: 300 } },
  );
}

/** GET /v1/account/:id — validates the token and returns fresh user/person/privileges. */
export async function getAccount(
  client: HttpClient,
  userId: string,
): Promise<AccountResponse> {
  return client.get<AccountResponse>(`/v1/account/${userId}`);
}

/**
 * Clears the HttpOnly auth cookie server-side. Best-effort — sign-out clears
 * local state regardless of whether this succeeds.
 */
export async function logout(client: HttpClient): Promise<void> {
  try {
    await client.post("/v1/account/logout");
  } catch {
    // Backend unreachable — nothing more to do; local state is cleared by the caller.
  }
}

/** GET /health — used for the eager reachability check on the install-URL step. */
export async function health(client: HttpClient): Promise<boolean> {
  try {
    const res = await client.get<{ status: string }>("/health");
    return res.status === "ok";
  } catch {
    return false;
  }
}
