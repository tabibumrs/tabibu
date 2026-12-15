# Tabibu — Frontend architecture

Where code goes and how the app talks to a hospital's backend. Visual rules:
[design.md](design.md); rendering/navigation patterns:
[data-rendering.md](data-rendering.md). Backend contract:
`backend/tabibu-server/design.md`.

Tabibu follows the OpenMRS flow (register → queue → triage → consult →
orders → results → disposition) over a concept- and department-driven schema:
adding a service is data, and adding a screen/form/order type is config.

## Layout

- **Routes** — `app/(tabs)/<module>/` per backend module (list screens and
  tab-only drill-downs); cross-module detail screens at root
  `app/<module>/[id].tsx` on the root Stack (see data-rendering.md).
  `app/new-form.tsx` hosts screen forms; `app/auth/` the sign-in flow.
- **Components** — module-first: `components/ui/` generic primitives
  (one folder each + `index.ts`), `components/<module>/` domain pieces,
  `components/screens/` the ScreenLayout system, `components/sheets/` the
  global sheet host + pages. Never a flat grab-bag folder.
- **Module registry** — [lib/modules.ts](../lib/modules.ts) is the single
  source for module ids (= backend module names), routes, icons, groups and
  CASL subjects. The rail, search and permissions derive from it.

## Stores (`store/`, zustand)

One store per backend module (`patients`, `visits`, `orders`, `clinical`,
`billing`, `inventory`, `notifications`, `admin`, `extensions`, `reference`…)
plus UI stores: `session` (profiles, auth), `ui` (stars, rail, prefs, and the
ephemeral global sheet stacks), `ability` (CASL rules), `drafts`, `route`.

Every store that calls the backend copies this client helper verbatim:

```ts
function getClient() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    // Read live — HttpClient is memoized per backendUrl.
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}
const errorMessage = (err: unknown) =>
  err instanceof SDKError ? err.message : "Something went wrong.";
```

Don't add `onUnauthorized` here — `session-store`'s boot sequence patches it
onto the cached client once. Store actions return `Result<T>`
(`{ok: true, data} | {ok: false, error}`).

## API layer (`lib/api/`)

One file per backend module of typed functions over `HttpClient`
(`lib/api/reference.ts` deliberately bundles enums + visit types, both boot
preloads). Every `List*` endpoint returns the envelope, never a bare array:

```ts
// types/api.ts — ListResponse<T> = { data: T[], options: ListOptions }
export async function listX(client: HttpClient): Promise<ListResponse<X>> {
  return client.get("/v1/x");
}
```

Stores unwrap `page.data`; `page.options` (meta, sort fields, filters) feeds
the filter sheet.

## Auth, tokens, permissions

- One client app talks to many hospital backends, so auth is
  **`Authorization: Bearer <token>` everywhere** (cookies can't cross
  origins). Login: `POST /v1/account/login → {token, user, person,
  is_super_admin, privileges}`.
- Token storage: `expo-secure-store` on native, `sessionStorage` on web
  (survives refresh, cleared with the tab). `getSessionClient` keeps separate
  auth/anonymous client caches.
- Permissions: `lib/ability.ts` `rulesFromPrivileges(privileges,
  isSuperAdmin)` maps `"<module>:<verb>"` privileges to CASL rules in
  `ability-store`. Frontend CASL is module-level: `useScreenAccess(module)`
  gates screens, `useCan(action, subject)` gates actions, `usePrivilege(p)`
  checks a raw privilege (e.g. `admin:system:view`). Record-level ACL stays
  server-side — render the 403 state, don't pre-compute.

## Forms & sheets

- **Forms** — `FormDefinition`s register themselves (`registerForm`,
  [lib/forms/registry.ts](../lib/forms/registry.ts)), imported once via
  `lib/forms/index`. `forms.open(id, context)` decides the surface from
  `presentation`; drafts persist through `hooks/use-draft` (draft-store) keyed
  by form + context, so any surface resumes the same draft.
  `DynamicForm` is the one field engine (`fields`/`values` or
  `model`/`config`; enum options resolved by the screen, never inside it).
- **Sheets** — pages register with `registerSheet`
  ([lib/sheets/registry.ts](../lib/sheets/registry.ts)), imported once via
  `components/sheets/pages`. `sheets.open` targets the focused screen's host.

## Realtime

All sockets authenticate with `?token=<jwt>` (browsers can't set WS headers)
and reconnect with exponential backoff via `RealtimeClient`
([lib/api/websocket-client.ts](../lib/api/websocket-client.ts)), stashed on
`globalThis` to survive Fast Refresh.

| Socket | Lifecycle | Frames |
|---|---|---|
| `/v1/notifications/realtime/ws` | Whole session (notifications-store) | `{type, data}`: `notification`, `update` (refetch/patch a module's data; refetch on reconnect — events aren't replayed), `audit_log` (reserved) |
| `/v1/admin/metrics/ws` | Admin → Resources focused (admin-store), silent reconnects | `snapshot` (figures, ~10 min history, jobs), `tick` every 1 s (rolling 1-min traffic), `job` on cron changes |
| `/v1/admin/metrics/logs/ws?file=server\|access` | Logs viewer focused | Raw log bytes; ≤256 KB tail on connect/switch, then appended lines; switch with `{"file": "access"}` |

Server-side privilege filtering means clients never filter socket events.

## Extensions

Third-party binaries managed by the backend; `app/(tabs)/extensions/` lists
and configures them (`store/extensions-store.ts`, `lib/api/extensions.ts`).
An extension UI opens in a WebView with a short-lived token from
`GET /v1/admin/extensions/:name/token` (don't cache past the session).

## Native dependencies & patches

`patch-package` runs on install (`patches/`). `react-native-screens` carries
TrueSheet's patch (sheets hide/restore with their screen on iOS) and is built
from source on iOS (`package.json → expo.autolinking.ios.buildFromSource`),
since Expo ships it precompiled. Native changes need a dev-client rebuild.

## Hooks worth knowing

`useBreakpoint` (JS breakpoint values — prefer `md:` classes for layout),
`useThemeColor` (token → colour string for SVG/StyleSheet), `useColorScheme`
(always from `@/hooks`, web-hydration safe), `useScreenAccess`, `useCan`,
`usePrivilege`, `useDraft`.
