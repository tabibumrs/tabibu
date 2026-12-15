/**
 * Admin store — user and role management, plus the two admin observability
 * sockets (server health on /v1/admin/metrics/ws, live logs on
 * /v1/admin/metrics/logs/ws).
 * Mirrors the backend `admin` module. `fetchUsers` was the first real
 * function here, added for the persons detail screen's "is this person
 * also a user account" check.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as adminApi from "@/lib/api/admin";
import type { Result } from "@/store/patients-store";
import type { ListOptions, ListResponse } from "@/types/api";
import { coreParamsKey } from "@/lib/api/utils";
import { useReferenceStore } from "@/store/reference-store";
import type {
  JobState,
  MetricsFrame,
  LiveSample,
  SystemSnapshot,
  User,
  UserWithPerson,
  Role,
  PrivilegeCatalog,
  CreateUserWithPersonRequest,
  UpdateUserRequest,
  RoleRequest,
  Department,
  DepartmentRequest,
  Installation,
  UpdateInstallationRequest,
} from "@/types/admin";
import {
  RealtimeClient,
  type ConnectionStatus,
} from "@/lib/api/websocket-client";

function getClient() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong.";
}

/** How far back the live series reaches. A snapshot seeds it with the
 * server's 10 s history (pkg/metrics.HistoryLen ≈ 10 min); each 1 s tick
 * then appends, so it fills in to one point a second as the tab stays open. */
const LIVE_SPAN_MS = 10 * 60_000;
/** Hard cap on the live series — 10 min of 1 s ticks. */
const LIVE_MAX = 600;

function sampleOf(
  time: number,
  cpu: number,
  mem: number,
  rpm: number,
  p95: number,
): LiveSample {
  return { time, cpu, mem, rpm, p95 };
}

/** Appends and trims by both age and count. */
function pushLive(live: LiveSample[], sample: LiveSample): LiveSample[] {
  const from = sample.time - LIVE_SPAN_MS;
  const next = [...live, sample];
  let start = Math.max(0, next.length - LIVE_MAX);
  while (start < next.length && next[start].time < from) start++;
  return start > 0 ? next.slice(start) : next;
}
/** Most log lines the viewer holds; older ones fall off. */
const MAX_LOG_LINES = 500;

export type LogFile = "server" | "access";

/** One parsed line from either log file. */
export interface LogLine {
  id: number;
  raw: string;
  time?: string;
  level?: string;
  message: string;
  /** Access log only. */
  method?: string;
  path?: string;
  status?: number;
  latencyMs?: number;
}

/** WS base for the active profile, read fresh on every (re)connect — never
 * snapshotted, since the active profile/token can change between attempts
 * (same "read live" rule as notifications-store's buildRealtimeUrl). */
function buildAdminWsUrl(path: string): string {
  const { activeProfileId, profiles, activeToken } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  const wsBase = profile.backendUrl.replace(/^http/, "ws"); // http->ws, https->wss
  const sep = path.includes("?") ? "&" : "?";
  return `${wsBase}${path}${sep}token=${encodeURIComponent(activeToken ?? "")}`;
}

/**
 * A page-scoped admin socket that survives Fast Refresh — the same
 * stash-on-globalThis arrangement as notifications-store (see its own doc
 * comment for why): the client is constructed once ever and calls through
 * mutable `handlers` that every store run rebinds, and the one-tick
 * disconnect debounce lets a remount echo for the same URL keep the socket.
 * Unlike notifications, reconnects are silent — no toasts; the screen shows
 * the status itself.
 */
interface SocketStash {
  client: RealtimeClient;
  handlers: {
    onMessage: (data: unknown) => void;
    onStatusChange: (status: ConnectionStatus) => void;
    /** Extra query for each (re)connect, read fresh every time. */
    query: () => string;
  };
  disconnectTimer: ReturnType<typeof setTimeout> | null;
  connectedUrl: string | null;
}

declare global {
  var __tabibuAdminMetrics: SocketStash | undefined;
  var __tabibuAdminLogs: SocketStash | undefined;
}

function stashedSocket(
  key: "__tabibuAdminMetrics" | "__tabibuAdminLogs",
  path: string,
  raw: boolean,
): SocketStash {
  const existing = globalThis[key];
  const handlers = existing?.handlers ?? {
    onMessage: () => {},
    onStatusChange: () => {},
    query: () => "",
  };
  // A stash from before `query` existed (Fast Refresh) gets the default.
  handlers.query ??= () => "";
  const client =
    existing?.client ??
    new RealtimeClient({
      buildUrl: () => buildAdminWsUrl(path + handlers.query()),
      raw,
      onMessage: (data) => handlers.onMessage(data),
      onStatusChange: (status) => handlers.onStatusChange(status),
    });
  const stash: SocketStash = {
    client,
    handlers,
    disconnectTimer: existing?.disconnectTimer ?? null,
    connectedUrl: existing?.connectedUrl ?? null,
  };
  globalThis[key] = stash;
  return stash;
}

function connectStashed(stash: SocketStash, path: string) {
  const url = buildAdminWsUrl(path);
  if (stash.disconnectTimer) {
    clearTimeout(stash.disconnectTimer);
    stash.disconnectTimer = null;
    if (stash.connectedUrl === url) return;
    stash.client.disconnect();
  }
  stash.connectedUrl = url;
  stash.client.connect();
}

function disconnectStashed(stash: SocketStash) {
  if (stash.disconnectTimer) clearTimeout(stash.disconnectTimer);
  stash.disconnectTimer = setTimeout(() => {
    stash.disconnectTimer = null;
    stash.connectedUrl = null;
    stash.client.disconnect();
  }, 0);
}

const METRICS_PATH = "/v1/admin/metrics/ws";
const LOGS_PATH = "/v1/admin/metrics/logs/ws";

// Server log: "2026/10/24 16:37:52 ERROR: auth: invalid token".
const SERVER_LINE = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})\s+([A-Z]+):\s?(.*)$/;

let nextLogId = 0;

function parseLogLine(raw: string, file: LogFile): LogLine {
  const id = nextLogId++;
  if (file === "access") {
    try {
      const j = JSON.parse(raw) as Record<string, unknown>;
      return {
        id,
        raw,
        time: typeof j.time === "string" ? j.time : undefined,
        level: typeof j.level === "string" ? j.level : undefined,
        message: typeof j.msg === "string" ? j.msg : raw,
        method: typeof j.method === "string" ? j.method : undefined,
        path: typeof j.path === "string" ? j.path : undefined,
        status: typeof j.status === "number" ? j.status : undefined,
        latencyMs: typeof j.latency_ms === "number" ? j.latency_ms : undefined,
      };
    } catch {
      return { id, raw, message: raw };
    }
  }
  const m = SERVER_LINE.exec(raw);
  return m
    ? { id, raw, time: m[1], level: m[2], message: m[3] }
    : { id, raw, message: raw };
}

interface AdminState {
  /** GET /admin/users — stateless passthrough, no store-level cache
   * (mirrors `store/visits-store.ts`'s own `fetchVisits`), since callers so
   * far only need a one-off lookup (e.g. `?person_id=`), not a shared list. */
  fetchUsers: (params?: QueryParams) => Promise<Result<ListResponse<UserWithPerson>>>;

  // ── Directory: users, roles, privileges, departments, installation ──
  /** Users fetched by the Admin → Users tab, keyed like patients' `lists`. */
  userLists: Record<string, { data: UserWithPerson[]; options: ListOptions | null }>;
  roles: Role[];
  catalog: PrivilegeCatalog | null;
  /** Every directory write goes through `run` — one Result-returning
   * wrapper, so actions stay one line each. */
  loadUsers: (params?: QueryParams) => Promise<Result<ListResponse<UserWithPerson>>>;
  loadRoles: () => Promise<Result<Role[]>>;
  loadCatalog: () => Promise<Result<PrivilegeCatalog>>;
  createUser: (body: CreateUserWithPersonRequest) => Promise<Result<User>>;
  updateUser: (id: string, body: UpdateUserRequest) => Promise<Result<unknown>>;
  setUserActive: (id: string, active: boolean) => Promise<Result<void>>;
  unlockUser: (id: string) => Promise<Result<void>>;
  retireUser: (id: string, reason?: string) => Promise<Result<void>>;
  resetPassword: (id: string, newPassword: string) => Promise<Result<void>>;
  usernameAvailable: (username: string) => Promise<boolean>;
  createRole: (body: RoleRequest) => Promise<Result<Role>>;
  updateRole: (id: number, body: RoleRequest) => Promise<Result<Role>>;
  retireRole: (id: number) => Promise<Result<void>>;
  rolePrivileges: (id: number) => Promise<Result<string[]>>;
  setRolePrivileges: (id: number, grant: string[], revoke: string[]) => Promise<Result<void>>;
  applyPolicy: (id: number, policy: string) => Promise<Result<void>>;
  createDepartment: (body: DepartmentRequest) => Promise<Result<Department>>;
  updateDepartment: (id: number, body: DepartmentRequest) => Promise<Result<Department>>;
  retireDepartment: (id: number) => Promise<Result<void>>;
  updateInstallation: (body: UpdateInstallationRequest) => Promise<Result<Installation>>;
  restrictResource: (table: string, id: string, restricted: boolean) => Promise<Result<void>>;
  grantResourceAccess: (table: string, id: string, userId: string) => Promise<Result<void>>;

  // ── Server health (Resources dashboard) ──
  metricsStatus: ConnectionStatus;
  /** Latest figures; null until the first `snapshot`. */
  system: SystemSnapshot | null;
  /** ~10 minutes of samples for the live charts, oldest first — 10 s apart
   * from the snapshot's history, then 1 s apart from the ticks. */
  live: LiveSample[];
  jobs: JobState[];
  /** Open while the Resources tab is focused — the server only samples
   * while some admin has this socket open. */
  connectMetrics: () => void;
  disconnectMetrics: () => void;

  // ── Live logs ──
  logsStatus: ConnectionStatus;
  logFile: LogFile;
  logLines: LogLine[];
  logsPaused: boolean;
  connectLogs: () => void;
  disconnectLogs: () => void;
  /** Switches the tailed file on the same socket. */
  setLogFile: (file: LogFile) => void;
  setLogsPaused: (paused: boolean) => void;
  clearLogs: () => void;
}

export const useAdminStore = create<AdminState>()((set, get) => {
  const metrics = stashedSocket("__tabibuAdminMetrics", METRICS_PATH, false);
  metrics.handlers.onStatusChange = (status) => set({ metricsStatus: status });
  metrics.handlers.onMessage = (data) => {
    const frame = data as MetricsFrame;
    switch (frame?.type) {
      case "snapshot": {
        const { history, jobs, ...snapshot } = frame.data;
        set({
          system: snapshot,
          live: history.map((p) =>
            sampleOf(Date.parse(p.t), p.cpu, p.mem, p.rpm, p.p95),
          ),
          jobs,
        });
        return;
      }
      case "tick": {
        const tick = frame.data;
        const prev = get().system;
        const memPct =
          tick.host.mem_total > 0
            ? (tick.host.mem_used / tick.host.mem_total) * 100
            : 0;
        set({
          system: {
            ...tick,
            // Slow lists only ride along once a minute — keep the last ones.
            http: {
              ...tick.http,
              slow_routes: tick.http.slow_routes ?? prev?.http.slow_routes,
            },
            database: {
              ...tick.database,
              slow_tables:
                tick.database.slow_tables ?? prev?.database.slow_tables,
            },
          },
          // Every tick feeds the live charts (they place points by time,
          // so the 10 s seed and the 1 s ticks sit side by side correctly).
          live: pushLive(
            get().live,
            sampleOf(
              Date.parse(tick.t),
              tick.host.cpu_pct,
              memPct,
              tick.http.rpm,
              tick.http.p95_ms,
            ),
          ),
        });
        return;
      }
      case "job": {
        const job = frame.data;
        const jobs = get().jobs;
        const exists = jobs.some((j) => j.name === job.name);
        set({
          jobs: exists
            ? jobs.map((j) => (j.name === job.name ? job : j))
            : [...jobs, job],
        });
        return;
      }
    }
  };

  // Frames are raw text chunks that can split a line, so the partial tail
  // of one chunk is held until the next completes it.
  let logRemainder = "";
  const logs = stashedSocket("__tabibuAdminLogs", LOGS_PATH, true);
  // Each (re)connect asks for the file the viewer is on, so the tail the
  // server opens with is already the right one.
  logs.handlers.query = () => `?file=${get().logFile}`;
  logs.handlers.onStatusChange = (status) => {
    set({ logsStatus: status });
    if (status !== "connected") return;
    // Every (re)connect resends the tail — drop what we hold so a reconnect
    // doesn't duplicate lines.
    logRemainder = "";
    set({ logLines: [] });
  };
  logs.handlers.onMessage = (data) => {
    if (get().logsPaused) return;
    const text = logRemainder + String(data);
    const parts = text.split("\n");
    logRemainder = parts.pop() ?? "";
    // A connect/switch sends up to 256 KiB of tail — only the newest lines
    // are ever kept, so only those are parsed.
    const file = get().logFile;
    const fresh = parts
      .slice(-MAX_LOG_LINES)
      .filter((line) => line.trim() !== "")
      .map((line) => parseLogLine(line, file));
    if (fresh.length === 0) return;
    set({ logLines: [...get().logLines, ...fresh].slice(-MAX_LOG_LINES) });
  };

  async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
    try {
      return { ok: true, data: await fn() };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  }
  /** Reference data (departments, installation) other screens read lives in
   * reference-store — refresh it after a directory write that changes it. */
  const refreshReference = () => void useReferenceStore.getState().fetchAll?.();

  return {
    userLists: {},
    roles: [],
    catalog: null,
    loadUsers: async (params) => {
      const res = await run(() => adminApi.listUsers(getClient(), params));
      if (res.ok) {
        set((s) => ({
          userLists: {
            ...s.userLists,
            [coreParamsKey(params)]: { data: res.data.data, options: res.data.options },
          },
        }));
      }
      return res;
    },
    loadRoles: async () => {
      const res = await run(async () => (await adminApi.listRoles(getClient(), { per_page: 100 })).data);
      if (res.ok) set({ roles: res.data });
      return res;
    },
    loadCatalog: async () => {
      const res = await run(() => adminApi.privilegeCatalog(getClient()));
      if (res.ok) set({ catalog: res.data });
      return res;
    },
    createUser: (body) => run(() => adminApi.createUserWithPerson(getClient(), body)),
    updateUser: (id, body) => run(() => adminApi.updateUser(getClient(), id, body)),
    setUserActive: (id, active) => run(() => adminApi.setUserActive(getClient(), id, active)),
    unlockUser: (id) => run(() => adminApi.unlockUser(getClient(), id)),
    retireUser: (id, reason) => run(() => adminApi.retireUser(getClient(), id, reason)),
    resetPassword: (id, newPassword) =>
      run(() => adminApi.resetPassword(getClient(), id, { new_password: newPassword })),
    usernameAvailable: async (username) => {
      try {
        return await adminApi.usernameAvailable(getClient(), username);
      } catch {
        return true;
      }
    },
    createRole: async (body) => {
      const res = await run(() => adminApi.createRole(getClient(), body));
      if (res.ok) void get().loadRoles();
      return res;
    },
    updateRole: async (id, body) => {
      const res = await run(() => adminApi.updateRole(getClient(), id, body));
      if (res.ok) void get().loadRoles();
      return res;
    },
    retireRole: async (id) => {
      const res = await run(() => adminApi.retireRole(getClient(), id));
      if (res.ok) void get().loadRoles();
      return res;
    },
    rolePrivileges: (id) => run(() => adminApi.listRolePrivileges(getClient(), id)),
    setRolePrivileges: (id, grant, revoke) =>
      run(async () => {
        if (grant.length) await adminApi.grantPrivileges(getClient(), id, { privileges: grant });
        if (revoke.length) await adminApi.revokePrivileges(getClient(), id, { privileges: revoke });
      }),
    applyPolicy: (id, policy) => run(() => adminApi.grantPrivileges(getClient(), id, { policy })),
    createDepartment: async (body) => {
      const res = await run(() => adminApi.createDepartment(getClient(), body));
      if (res.ok) refreshReference();
      return res;
    },
    updateDepartment: async (id, body) => {
      const res = await run(() => adminApi.updateDepartment(getClient(), id, body));
      if (res.ok) refreshReference();
      return res;
    },
    retireDepartment: async (id) => {
      const res = await run(() => adminApi.retireDepartment(getClient(), id));
      if (res.ok) refreshReference();
      return res;
    },
    updateInstallation: async (body) => {
      const res = await run(() => adminApi.updateInstallation(getClient(), body));
      if (res.ok) refreshReference();
      return res;
    },
    restrictResource: (table, id, restricted) =>
      run(() =>
        restricted
          ? adminApi.restrictResource(getClient(), table, id)
          : adminApi.unrestrictResource(getClient(), table, id),
      ),
    grantResourceAccess: (table, id, userId) =>
      run(() => adminApi.grantResourceAccess(getClient(), table, id, userId)),

    fetchUsers: async (params) => {
      try {
        const page = await adminApi.listUsers(getClient(), params);
        return { ok: true, data: page };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    metricsStatus: metrics.client.getStatus(),
    system: null,
    live: [],
    jobs: [],
    connectMetrics: () => connectStashed(metrics, METRICS_PATH),
    disconnectMetrics: () => disconnectStashed(metrics),

    logsStatus: logs.client.getStatus(),
    logFile: "server",
    logLines: [],
    logsPaused: false,
    connectLogs: () => {
      logRemainder = "";
      set({ logLines: [] });
      connectStashed(logs, LOGS_PATH);
    },
    disconnectLogs: () => disconnectStashed(logs),
    setLogFile: (file) => {
      if (file === get().logFile) return;
      logRemainder = "";
      set({ logFile: file, logLines: [] });
      // The server resends the new file's tail on switch.
      logs.client.send(JSON.stringify({ file }));
    },
    setLogsPaused: (paused) => set({ logsPaused: paused }),
    clearLogs: () => set({ logLines: [] }),
  };
});
