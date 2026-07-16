import { type HttpClient } from "./http-client";
import { User } from "@/types/admin";
import { Person } from "@/types/persons";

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
 * POST /v1/account/login. The token is now returned in the JSON body so
 * native can store it per-profile in secureStore and replay it as a Bearer
 * header — and web can use it for the same cross-origin flow. The HttpOnly
 * cookie is still set by the backend as a belt-and-suspenders for same-origin
 * deployments, but neither platform relies on it as the primary auth path.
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
 * No-op on native. There's no server-set cookie for native to clear (its
 * session is the Bearer token, dropped client-side by the caller) — see
 * store/session-store.ts `signOut`/`removeProfile`.
 */
export async function logout(_client: HttpClient): Promise<void> {}

/** GET /health — used for the eager reachability check on the install-URL step. */
export async function health(client: HttpClient): Promise<boolean> {
  try {
    const res = await client.get<{ status: string }>("/health");
    return res.status === "ok";
  } catch {
    return false;
  }
}
