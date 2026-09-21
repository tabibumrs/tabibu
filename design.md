# Tabibu — Design System

> Single source of truth for how Tabibu looks, feels, and is composed.
> If you are an AI agent or a developer working on a branch, **read this first**
> and follow it. When in doubt, match what is already here rather than inventing
> a new pattern.

Tabibu is a hospital information system. The flow model is **OpenMRS**: patients
move through _register → queue → triage → consultation → orders (lab / pharmacy /
imaging) → results → disposition_. The data model (see the SQL schema) is
**concept- and department-driven**: everything orderable, every result, and
every document is generic and parameterised by a `concept` + a `department_id` +
scoped `attribute_types`. _Adding a service is DATA, not DDL._

**The UI mirrors that thesis.** Our north star:

> **Adding a screen, a form, or an order type should be CONFIG, not new
> components.** One `ScreenLayout`, one `DynamicForm`, one `OrderPanel`, one
> `DataTable` — fed by configuration objects, not copy-pasted per department.

---

## 1. Principles

1. **Config over code.** A new lab vs. pharmacy order is a different config fed
   to the same component. A new department screen is a `ScreenLayoutConfig`, not
   a bespoke layout. Mirror the schema's `*_attribute_type` pattern in the UI.
2. **One source of truth per concept.** Modules live in
   [lib/modules.ts](lib/modules.ts). Permissions derive from it (CASL). The
   sidebar derives from it. Never hand-maintain a parallel list.
3. **Permission-gated by default.** Every screen and action is gated by CASL
   (`useCan`, `useScreenAccess`). If a user can't `view` a subject, it does not
   render — not merely disabled.
4. **Simple to adopt, modern to look at.** Clinic staff are not power users.
   Favour obvious affordances, generous tap targets (min 44–48px), plain
   language, and one clear primary action per screen.
5. **Calm surfaces, decisive accents.** Mostly white/neutral. Purple is reserved
   for _the_ primary action and active state. Clinical status uses a fixed,
   meaning-bound colour set (never decorative).
6. **Responsive, not two apps.** Same components adapt across phone → desktop via
   `useBreakpoint` and Uniwind `md:`/`lg:` prefixes. Desktop gets the rail;
   mobile gets the bottom bar.

---

## 2. Brand & Color

White mode now; **theme-able later** (do not hardcode hex in components — use the
semantic tokens below, defined in [global.css](global.css)).

### Brand

| Token                   | Value                    | Use                                            |
| ----------------------- | ------------------------ | ---------------------------------------------- |
| `primary`               | **Violet 600 `#7C3AED`** | The one primary action, active nav, focus ring |
| `primary` hover/pressed | `#6D28D9`                | Hover / active depth                           |
| `accent` (soft brand)   | `#F5F3FF`                | Selected-row tint, soft chips, hover bg        |
| `primary-foreground`    | `#FFFFFF`                | Text/icon on purple                            |

**Rule:** at most one purple primary button per view. Everything else is
`secondary`, `outline`, or `ghost`. Purple is a signal, not a decoration.

### Clinical status tokens (meaning-bound — never reuse for decoration)

These map directly to schema enums so a status renders identically everywhere.

| Token                  | Color           | Maps to enum value(s)                                                                                              |
| ---------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------ |
| `danger` / `emergency` | red `#DC2626`   | `triage_priority='emergency'`, `obs_interpretation='critical'`, `is_critical`                                      |
| `warning` / `urgent`   | amber `#D97706` | `triage_priority='urgent'`, `obs_interpretation in (high,low,abnormal)`                                            |
| `success` / `routine`  | green `#16A34A` | `triage_priority='not_urgent'`, `order_status='completed'`, `obs_interpretation='normal'`, `payment_status='paid'` |
| `info` / `in-progress` | blue `#2563EB`  | `order_status='in_progress'`, `encounter_status='ongoing'`                                                         |
| `neutral` / `new`      | zinc `#52525B`  | `order_status='ordered'`, "New" patient, drafts                                                                    |

Each has a `-soft` background (e.g. `bg-success-soft text-success`) for pills.
**Status pills are always soft-bg + colored text + colored dot**, never full
saturated fills (those are reserved for primary actions).

### Surfaces

`background` (app), `card` (raised panels, `rounded-2xl` + hairline `border`),
`muted` (inset fills, table header), `border` (hairlines), `muted-foreground`
(secondary text). See tokens in [global.css](global.css).

---

## 3. Typography

System font stack (see [constants/theme.ts](constants/theme.ts) `Fonts`).

| Role             | Class                                                                  | Notes                                          |
| ---------------- | ---------------------------------------------------------------------- | ---------------------------------------------- |
| Screen title     | `text-2xl font-bold`                                                   | One per screen, in the hero top bar            |
| Section heading  | `text-lg font-semibold`                                                | Card titles                                    |
| Body             | `text-sm` / `text-base`                                                | Default content                                |
| Label / overline | `text-xs font-semibold uppercase tracking-wider text-muted-foreground` | Field labels, section overlines, table headers |
| Data / numeric   | `font-mono` for IDs, codes, vitals                                     | e.g. `ORT-10483`, `BP 120/80`                  |

Patient identifiers (`patient_identifiers.identifier`), order numbers, and codes
are always monospace.

---

## 4. Spacing, Radius, Elevation

- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32. Default gap `gap-3` (12), card
  padding `p-4`/`p-6`.
- **Radius:** base `--radius: 0.5rem`. Cards `rounded-2xl`, buttons `rounded-md`
  (full `rounded-full` for pills/filter chips/avatars), inputs `rounded-xl`.
- **Elevation:** prefer a hairline `border border-border` over heavy shadows.
  Floating surfaces (command menu, rail, popovers) use the **glass**
  `AdaptiveView` (blur) + thin border. Reserve `shadow-lg` for the spotlight
  palette only.

---

## 5. Layout & Navigation

### 5.1 The shell

- **Desktop (`md+`): expandable left rail** —
  [components/ui/floating-tab-bar](components/ui/floating-tab-bar/floating-tab-bar.tsx).
  Collapsed ≈ 60px icons; expands on hover / pin to ≈ 230px showing labels.
  Width and content `paddingLeft` both animate with `duration.ui` (180 ms).
  Items are **derived from the module registry**, filtered by CASL `view` access
  and by the user's **starred modules**. A persistent search button sits below
  the rail (desktop) or to the right of the tab pill (mobile).
- **Mobile:** floating bottom bar (up to 4 starred items + Settings) + search
  button floated to the right of the pill.

### 5.2 Starred modules & department views

- A user **stars** modules; starred modules are what appear on their rail. All
  workspace state (starred modules, active department, sidebar-pinned flag) lives
  in [store/ui-store.ts](store/ui-store.ts) and is persisted via AsyncStorage on
  native and `localStorage` on web.
- **Departments have different default views** — a reception user, a triage
  nurse, and a pharmacist start with different pinned modules. Presets live in
  [lib/departments.ts](lib/departments.ts) keyed to `departments.code` from the
  schema. Stars override/extend the department default.
- The full catalog is always reachable via the search modal, even if not pinned.
- `searchOpen` (boolean) also lives in `ui-store` but is excluded from
  persistence via `partialize` — it resets to `false` on every app start.

### 5.3 The search / command modal — **keep**

[components/search/index.tsx](components/search/index.tsx), launched from the
persistent search button in the shell. Web = centered palette; native = bottom
sheet. It provides **module navigation** (jump to any accessible module) with
inline star toggles so users can manage their sidebar without leaving the current
screen. For patient-first flows use **PatientPicker** / the spotlight in
patient-select mode instead.

### 5.4 ScreenLayout & the collapsing hero — **keep**

Every screen is a
[ScreenLayout](components/screens/screen-layout/screen-layout.tsx) fed a
`ScreenLayoutConfig`. The hero uses `ParallaxScrollView`: **scroll up collapses
the hero** (stats/cards animate to 0 height) giving the main view more room —
this behaviour is a keeper, do not remove it.

`ScreenLayout` also animates `paddingLeft` (using `duration.ui`) so content
shifts smoothly when the sidebar is pinned or unpinned on `md+` screens.

`ScreenLayoutConfig` (see [types.ts](components/screens/screen-layout/types.ts)):

```ts
{
  module,            // ScreenModule — drives access + identity
  title,             // screen title
  action,            // the ONE primary quick action for this screen
  topBarRight,       // calendar | search | select | both
  summaryCards,      // hero stats — ADMIN / analytics screens only
  quickActions,      // hero/body action buttons — operational screens
  tabs,              // in-screen segmented tabs
}
```

### 5.5 Per-screen quick action

**Every screen declares exactly one primary action** in `config.action`, tied to
its purpose:

| Screen                  | Quick action                     |
| ----------------------- | -------------------------------- |
| Patients                | New Patient                      |
| Triage                  | Check Vitals → (select patient)  |
| Consults / Clinical Ops | Start Consultation               |
| Laboratory              | (worklist; results entry inline) |
| Pharmacy                | New Dispense                     |

If the action needs a patient first, it opens the **spotlight in patient-select
mode**, then routes into the form.

### 5.6 Dashboard = quick actions, **no stats**

The default dashboard is a grid of **quick-action buttons**, not metric cards.
**Stats/summary cards appear only in the Admin dashboard.** Use `quickActions`
on operational screens; reserve `summaryCards` for admin/analytics.

---

## 6. Components (build on what exists)

> **Mandatory lookup order before writing any new component — see §11.**

| Component                     | Path                                                                        | Notes                                                                                                                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button                        | [button](components/ui/button/button.tsx)                                   | `variant`: default(purple)/secondary/outline/ghost/destructive/link. One `default` per view.                                                                                                                                 |
| Select                        | [select](components/ui/select/select.tsx)                                   | Dropdowns, filters                                                                                                                                                                                                           |
| Tooltip                       | [tooltip](components/ui/tooltip/tooltip.tsx)                                | Rail labels when collapsed                                                                                                                                                                                                   |
| Command menu                  | [command-menu](components/ui/command-menu/command-menu.tsx)                 | Patient-select spotlight; list & grid layouts                                                                                                                                                                                |
| **Accordion**                 | [accordion](components/ui/accordion/accordion.tsx)                          | Expandable rows. `trigger` prop accepts `ReactNode`. If the trigger needs expand state, make it a component and call `useAccordionItem()` (re-exported from the same file) inside it. Never build a manual toggle accordion. |
| Grid                          | [grid](components/ui/grid/grid.tsx)                                         | Responsive auto-columns                                                                                                                                                                                                      |
| AdaptiveView                  | [adaptive-view](components/ui/adaptive-view/adaptive-view.tsx)              | Glass/blur surface                                                                                                                                                                                                           |
| AdaptiveGlassGroup             | [adaptive-glass-group](components/ui/adaptive-view/adaptive-glass-group.tsx) | Wraps 2+ **tightly adjacent** `AdaptiveView`s (no dead space between/around them — see mobile tab bar) in one `GlassContainer` so iOS 26 Liquid Glass blends them as one surface. No-ops elsewhere. Never size it larger than its interactive children — it doesn't pass touches through empty space, and blocked touch on the sidebar's rail+search when tried there.                                                     |
| **StatusPill**                | [status-pill](components/ui/status-pill/status-pill.tsx)                    | Feed any schema enum → token + dot + label. `size="sm"` for dense rows. Use everywhere.                                                                                                                                      |
| **FilterPills**               | [filter-pills](components/ui/filter-pills/filter-pills.tsx)                 | The All/Active/New… list filter row                                                                                                                                                                                          |
| **AppLauncher ("Apps")**      | [app-launcher](components/ui/app-launcher/app-launcher.tsx)                 | Hero top-right; add/remove modules from the sidebar (stars)                                                                                                                                                                  |
| **SearchModal**               | [search](components/search/index.tsx)                                       | Shell search button target. Module navigation + inline star toggles. Items sourced from `MODULE_REGISTRY` filtered by CASL; `useUIStore` drives starred state.                                                               |
| **Avatar**                    | [ui/avatar](components/ui/avatar/index.tsx)                                 | Initials on muted circle                                                                                                                                                                                                     |
| **PatientHeaderCard**         | [patients/patient-header-card](components/patients/patient-header-card.tsx) | Patient identity card (detail/triage/consult)                                                                                                                                                                                |
| **PatientPicker**             | [patients/patient-picker](components/patients/patient-picker.tsx)           | Spotlight-as-patient-search for Add-to-queue / triage intake                                                                                                                                                                 |
| **PatientRow**                | [patients/patient-row](components/patients/patient-row.tsx)                 | Registry list row                                                                                                                                                                                                            |
| **QueueRow**                  | [triage/queue-row](components/triage/queue-row.tsx)                         | Queue/worklist row (triage, consult, pharmacy)                                                                                                                                                                               |
| **OrderRow / OrderAccordion** | [orders/](components/orders/)                                               | Order rows; accordion uses `Accordion` + `AccordionItem`                                                                                                                                                                     |
| **DynamicForm**               | [dynamic-form](components/ui/dynamic-form/dynamic-form.tsx)                 | Config-driven form engine — see below                                                                                                                                                                                        |
| **RecordVitalsModal**         | [clinical/record-vitals-modal](components/clinical/record-vitals-modal.tsx) | Hosts the vitals DynamicForm + optional queue move                                                                                                                                                                           |

### DynamicForm — the config-driven engine (built)

[DynamicForm](components/ui/dynamic-form/dynamic-form.tsx) is one rendering
engine reached two ways:

- **`fields`/`values`/`onChange`** — an explicit `FieldConfig[]` array, for
  forms whose field list is only known at runtime (vitals — discovered from
  `GET /concepts/sets/.../members`, genuinely not derivable from a static TS
  type). E.g. [lib/forms/vitals.ts](lib/forms/vitals.ts) (`VITALS_FIELDS`
  echoes the `vitals` columns), [lib/forms/clinical.ts](lib/forms/clinical.ts),
  [lib/forms/orders.ts](lib/forms/orders.ts).
- **`model`/`config`/`onChange`** — pass a real object (e.g. a `POST /persons`
  request body shape) and DynamicForm *infers* each field's type from the
  value itself (`typeof`/`instanceof`), with `config[key]` overriding/
  refining per-key where inference isn't enough (a phone number is a
  `string` but should render `PhoneInput`, not a plain `Input`). Clones the
  `model` on init (`lib/utils.ts`'s `deepClone`) so edits can never mutate a
  parent-owned object — exposes a `ref`-based `{getValue, reset}` handle for
  reading the final value at submit time.

Both funnel into the same per-field renderer, so the full type vocabulary
below applies either way:

| Type | Renders | Notes |
|---|---|---|
| `text` (default for `string`) | `Input` | `prefix`/`unit` shown as leading/trailing text |
| `password` | `PasswordInput` | |
| `phone` | `PhoneInput` | |
| `masked` | `MaskedInput` | `mask`/`preset` |
| `otp` | `InputOTP` | |
| `textarea` | `Textarea` | |
| `number` (default for `number`) | `NumberInput` | `min`/`max`/`step`, `unit` shown alongside |
| `boolean` (default for `boolean`) | `Switch` | |
| `checkbox` | `Checkbox` | |
| `date` (default for `Date`) | `DatePicker` | give an explicit `type:"date"` when the initial value is `undefined` — nothing to infer from |
| `select` | `Select` | `options` |
| `radio-group` | `RadioGroup` | `options` — better UX than `Select` for a handful of choices |
| `toggle-group` | `ToggleGroup` | `options` — segmented alternative to `Select` |
| `tags` (default for a non-empty `Array<string \| number>`) | `TagsInput` | explicit `type:"tags"` required when the array starts empty |
| `list` (never auto-inferred) | repeatable rows, each its own recursive `DynamicForm` | requires `itemDefault: () => T` (a factory — an empty array has nothing to infer an element shape from) + optional `itemConfig`/`itemLabel`/`listMin`/`listMax` |
| `object` (default for a plain object) | recursive `DynamicForm` | only wrapped in a show/hide affordance when not `required`: `nestedDisplay:"toggle"` (Yes/No via `ToggleGroup`) or `"accordion"` (default — collapsed `AccordionItem`, better for something like an address section). A `required` nested object always renders directly |

Enum-backed `options` are resolved by the *screen*, not DynamicForm itself —
DynamicForm never imports `store/reference-store.ts`, keeping it reusable
and testable without a live store:

```ts
config: {
  payment_type: {
    type: "select",
    options: enumOptions(useReferenceStore.getState().enums.payment_type),
  },
}
```

`enumOptions`/`formatLabel` live in [lib/forms.ts](lib/forms.ts) (title-cases
`snake_case`/`camelCase` — no acronym dictionary, so `"sha"` → `"Sha"` not
`"SHA"`; pass hand-written `options` when exact labels matter).

### Chart workspace (built)

The patient chart has a **fixed right rail + an Actions menu** that drive
slide-in **`WorkspacePanel`**s (the OpenMRS Order-basket / Visit-note /
Clinical-forms pattern). UI state lives in
[store/workspace-store.ts](store/workspace-store.ts) so both the hero "Actions"
button and the rail drive it. Panels live in
[components/patients/workspace/](components/patients/workspace/):

- **Order Basket** ([order-basket-panel](components/patients/workspace/order-basket-panel.tsx))
  — Drug + Lab sections; Add → DynamicForm `orderFields(kind)`
  ([lib/forms/orders.ts](lib/forms/orders.ts)) → basket → Sign and close →
  `addOrder`. This is the **OrderPanel**.
- **Visit Note** ([visit-note-panel](components/patients/workspace/visit-note-panel.tsx))
  — DynamicForm (`VISIT_NOTE_FIELDS`) → `addVisitNote`.
- **Clinical Forms** ([clinical-forms-panel](components/patients/workspace/clinical-forms-panel.tsx))
  — template list ([lib/forms/clinical.ts](lib/forms/clinical.ts) `CLINICAL_FORMS`)
  → DynamicForm. A clinical form is just a named field config.

> When a screen's hero `action` needs local state (open a menu/panel), build the
> `ScreenLayoutConfig` **inside** the component (see triage & patient detail),
> or drive it from a small UI store like `workspace-store`.

### Still to build (same pattern)

- **`DataTable`** — config-driven columns; check [aniui.dev/docs](https://www.aniui.dev/docs)
  first (AniUI ships a `DataTable` component). Reuse the rail icon set inline
  with text labels (icons alone never label a column).
- Persist clinical-form submissions (currently demo-close); diagnosis search
  backed by `concept_answers`.

---

## 7. Module-First Folder Structure

The frontend mirrors the backend module organisation (see
`Backend/Tabibu-Server/modules/`). Adding a new end-to-end feature means
touching clearly-scoped folders — not hunting through a flat structure.

### App routes (`app/(tabs)/`)

Each backend module gets its own subfolder. Plain folders, **no `_layout.tsx`
per module** (avoids the nested-Stack-in-Stack instability in this Expo Router
version). Expo Router auto-resolves navigation within each folder.

```
app/(tabs)/
  index.tsx              # Dashboard
  patients/              # Backend: patients + persons modules
    index.tsx            # Patient list + queue
    [id].tsx             # Patient chart / workspace
    register.tsx         # New patient registration
  triage/                # Triage workflow (visits:read privilege)
    index.tsx
  clinical/              # Backend: clinical module
    index.tsx
  orders/                # Backend: orders module
    index.tsx
  pharmacy/              # Backend: orders (kind=drug)
    index.tsx
  laboratory/            # Backend: orders (kind=lab/imaging)
    index.tsx
  billing/               # Backend: billing module (scaffold)
  inventory/             # Backend: inventory module (scaffold)
  notifications/         # Backend: notifications module (scaffold)
  admin/                 # Backend: admin module (scaffold)
  reports/
  settings/
```

### Components (`components/`)

Module-first — components live in the folder that matches their module:

| Folder                  | Contains                                                            |
| ----------------------- | ------------------------------------------------------------------- |
| `components/ui/`        | Generic reusable primitives (Button, Input, Avatar, BottomSheet, …) |
| `components/patients/`  | PatientRow, PatientHeaderCard, PatientPicker, `workspace/`          |
| `components/triage/`    | QueueRow                                                            |
| `components/orders/`    | OrderRow, OrderAccordion                                            |
| `components/clinical/`  | RecordVitalsModal                                                   |
| `components/auth/`      | AuthForm, ProfilePicker, BackendUrlStep                             |
| `components/screens/`   | ScreenLayout system (unchanged)                                     |
| `components/dashboard/` | QuickActionGrid (unchanged)                                         |
| `components/search/`    | SearchModal (unchanged)                                             |

**Rule:** never recreate `components/clinic/` or any flat grab-bag. New
clinical/domain components belong in their module folder.

### Stores (`store/`)

Stores follow the same module boundary. The monolithic `clinic-store.ts` no
longer exists — it was split across:

| Store                    | Module(s)         | Description                             |
| ------------------------ | ----------------- | --------------------------------------- |
| `patients-store.ts`      | patients, persons | Patient registry + demographics         |
| `queue-store.ts`         | visits (workflow) | Queue entries + stage machine           |
| `orders-store.ts`        | orders            | Lab, drug, imaging orders               |
| `clinical-store.ts`      | clinical          | Vitals, visit notes                     |
| `workspace-store.ts`     | —                 | Workspace panel open/close (ephemeral)  |
| `session-store.ts`       | admin (auth)      | Profiles, auth, auth-flow form state    |
| `reference-store.ts`     | admin, visits     | Enum catalog + visit types (preloaded at boot) |
| `ui-store.ts`            | —                 | Starred modules, sidebar, rail position |
| `ability-store.ts`       | —                 | CASL rules                              |
| `billing-store.ts`       | billing           | Scaffold                                |
| `inventory-store.ts`     | inventory         | Scaffold                                |
| `notifications-store.ts` | notifications     | Scaffold                                |
| `admin-store.ts`         | admin             | Scaffold                                |

### Store API client pattern

Every store that fetches from the backend defines a module-level `getClient()` function and a matching `errorMessage()` helper. Copy this verbatim — do not inline the logic or capture values at import time:

```ts
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";

function getClient() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    // Read live — HttpClient is memoized per backendUrl, so getAuthToken
    // must not snapshot the token at call time.
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong.";
}
```

**Why no `onUnauthorized` here**: `session-store`'s boot sequence (`onRehydrateStorage` on native, the async boot IIFE on web) calls `getSessionClient` with `onUnauthorized: handleUnauthorized` before `hasHydrated` flips to `true`. `getSessionClient` patches that handler onto the cached `HttpClient` for the active backend URL. Every subsequent `getClient()` call with the same URL returns the same already-patched instance. Adding `onUnauthorized` in domain stores is redundant — and would cause the toast to fire on boot-time 401s that should be silent.

**Stores that use this pattern**: `extensions-store`, `reference-store`, `patients-store`, `queue-store`, `orders-store`, `clinical-store`, `billing-store`, `inventory-store`, `admin-store`, `notifications-store`.

**Stores that do NOT**: `session-store`, `ui-store`, `ability-store`, `workspace-store` — these never call backend endpoints directly.

### API layer (`lib/api/`)

One file per backend module. Pattern: typed functions that call `getSessionClient`
and return typed data. `auth.ts`/`auth.web.ts`, `session-client.ts`, and
`extensions.ts` are complete; all others are scaffolds waiting for backend
endpoints.

**Exception: `lib/api/reference.ts`** bundles `listEnums` (admin module,
`GET /enums`) and `listVisitTypes` (visits module, `GET /visits/types`) into
one file despite coming from two different backend modules. Both exist
purely to serve the same frontend concern — preload reference/lookup data
once at boot (`store/reference-store.ts`), use it everywhere — and neither
module has any other frontend-facing surface yet worth its own file. This
is the one deliberate departure from "one file per module"; don't read it
as an oversight if a future module needs its own dedicated file.

### List response envelope (`types/api.ts`)

Every backend `List*` endpoint returns `pkg/listquery.Page[T]`
(tabibu-server/design.md §21) — **never a bare array**:

```json
{
  "data": [{ "...": "..." }],
  "options": {
    "meta": { "page": 1, "per_page": 20, "total": 143, "total_pages": 8 },
    "sort_fields": [{ "field": "created_at", "label": "Registration date" }],
    "filters": [{ "field": "query", "type": "string", "label": "Search by name or phone" }]
  }
}
```

`types/api.ts` mirrors this as `ListResponse<T>` (`{data: T[], options: ListOptions}`).
Every `lib/api/*.ts` function calling a `List*` endpoint returns `Promise<ListResponse<T>>`,
not `Promise<T[]>` — the raw JSON body is the envelope, not the array, so typing the
function as returning `T[]` directly compiles fine but is wrong at runtime (`.map is not
a function` the moment a store calls it on the untyped response). The calling store
unwraps `page.data` into its own state; `page.options` can be ignored until that
screen actually builds pagination/sort/filter UI — no need to wire it up early, but the
type is there so adding that UI later isn't a breaking change to the API layer.

```ts
// lib/api/<module>.ts
export async function listX(client: HttpClient): Promise<ListResponse<X>> {
  return client.get("/v1/x");
}

// store/<module>-store.ts
const page = await xApi.listX(getClient());
set({ items: page.data, loading: false });
```

### Module registry (`lib/modules.ts`)

14 modules registered (up from 8). IDs match backend module names exactly so
`rulesFromPrivileges()` maps backend privilege strings (e.g. `clinical:read`)
directly to frontend module visibility — no translation layer. Frontend CASL is
**module-level only**: which tabs render, which quick-actions appear. Fine-grained
within-module checks are backend responsibility.

`requiredPrivilege: "always"` → visible to every signed-in user (`dashboard`,
`settings`). All other modules require the matching privilege from the login
response.

---

## 8. Patterns & Conventions

- **Avatars:** initials on `muted` circle until `photo_url` exists.
- **Empty states:** plain sentence in `text-muted-foreground` (e.g. "No recent
  orders found."), never a blank panel.
- **Dates:** absolute + relative ("Jun 22, 2026 · 2 days ago"). `Never` in italic
  when null.
- **Forms:** label overline (§3) above input; required marked; one primary submit
  - a quiet "Save Draft". Validation inline, not on a toast only.
- **Tap targets:** min 44×48 (buttons already enforce `min-h-12`).
- **Accessibility:** every icon-only control has `accessibilityLabel`; active nav
  sets `accessibilityState={{ selected }}`.
- **Naming:** files `kebab-case.tsx`; components `PascalCase`; one component per
  folder with `index.ts` re-export (match existing `components/ui/*`).
- **Styling:** Uniwind `className` for layout/color; `StyleSheet`/Reanimated only
  for measured/animated values. Use `cn()` from [lib/utils.ts](lib/utils.ts).
- **Haptics:** interactive controls render on `HapticPressable`
  (`components/ui/haptic-pressable`), not a raw `Pressable` — but the haptic
  itself stays off (`hapticsDisabled` defaults `true`) unless the press leads
  to a consequential/major change: sign-in or a form's final submit
  (`Button`'s own `haptic` prop), a destructive confirm (`Alert`'s
  non-`cancel` buttons), switching the active profile. Navigation, opening a
  menu/sheet, and reversible preference picks stay silent — a haptic on every
  tap cheapens the ones that should mean something.
- **Animations:** all Reanimated usage **must** import from
  `@/components/ui/animate` — see §10. Never hardcode durations or spring configs
  inline.
- **New components:** follow the mandatory lookup order in §11 before writing
  anything new.

---

## 9. Hooks Reference

All hooks live in [hooks/](hooks/). Import from `@/hooks/<hook-name>`.
For `className`-based layout decisions use Uniwind responsive prefixes instead
of hooks — hooks are for StyleSheet values, conditional logic, and access checks.

### `useBreakpoint` — responsive logic in StyleSheet code

```ts
import { useBreakpoint } from "@/hooks/use-breakpoint";

const { md, lg, is, select, current, width } = useBreakpoint();
```

Matches the Tailwind / Uniwind breakpoints (`sm` 640 / `md` 768 / `lg` 1024 /
`xl` 1280 / `2xl` 1536). Returns boolean shorthands (`md`, `lg`, …) and two
helpers:

| Helper        | Signature                                             | Use                                                                                 |
| ------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `is(bp)`      | `(bp: Breakpoint) => boolean`                         | Single breakpoint gate — `is('lg')`                                                 |
| `select(map)` | `(values: Partial<Record<BreakpointOrBase, T>>) => T` | Cascade the largest matching key, like Tailwind — `select({ xs: 1, md: 2, lg: 3 })` |

**Rule:** use Uniwind `md:` / `lg:` prefixes in `className` strings; reach for
`useBreakpoint` only when you need a JS value (e.g. column count, StyleSheet
dimension, conditional render).

```tsx
// className — prefer this
<View className="flex-col md:flex-row" />;

// StyleSheet value — use the hook
const { md, select } = useBreakpoint();
const columns = select({ xs: 2, md: 4 }) ?? 2;
const layout: FlexAlignType = md ? "row" : "column";
```

### `useCan` — single permission check

```ts
import { useCan } from "@/hooks/use-can";

const canCreateOrder = useCan("create", "Order");
```

Thin wrapper around `useAbilityStore` + CASL `ability.can(action, subject)`.
Use for **inline** permission gates (show/hide a button, a column, an action).
For whole-screen access use `useScreenAccess` instead.

Available actions: `"view" | "create" | "edit" | "delete" | "manage"` (defined
in [lib/ability.ts](lib/ability.ts) `AppActions`).

### `useScreenAccess` — module-level screen guard

```ts
import { useScreenAccess } from "@/hooks/use-screen-access";

const allowed = useScreenAccess("laboratory");
if (!allowed) return <Redirect href="/" />;
```

Calls `useCan("view", MODULE_SUBJECT[module])`. Every screen must call this at
the top and redirect (or return null) when `false`. The module registry +
`MODULE_SUBJECT` map drive this automatically — no per-screen subject strings.

### Where CASL rules come from — the backend RBAC bridge

The backend (Tabibu-Server) is the source of truth for _who can do what_ — see
its `design.md` §17. The frontend never re-derives that policy, it only
translates the backend's output into CASL rules:

```
POST /v1/account/login → { token, role_id, is_super_admin, privileges }
                              ↓
        lib/ability.ts `rulesFromPrivileges(privileges, isSuperAdmin)`
                              ↓
              ability-store.setRules(...) — same store useCan reads
```

`rulesFromPrivileges` maps each `"<module-id>:<verb>"` privilege string (e.g.
`"patients:read"`) to a CASL rule on that module's `caslSubject`; unknown
module ids or verbs are skipped rather than guessed. `is_super_admin` short-
circuits to `ADMIN_RULES` (`manage all`), mirroring the backend's super_admin
bypass.

`store/session-store.ts` (`signIn`) tries the real backend first; since no
real user accounts are seeded yet, **any** failure (unreachable backend or a
reachable one rejecting the demo credentials) falls back to the seeded
`rulesForPersona` path, so the app stays demoable standalone per §12 below
while becoming real for any account that actually exists in the backend. Once
real and demo accounts need to coexist, that fallback should become an
explicit user choice instead of silent.

Record-level visibility (the backend's `restricted_resources` /
`resource_access_grants` ACL) is **not** mirrored here — it stays
server-enforced. The frontend shows the appropriate empty/error state on a
403, it does not pre-compute which records are restricted.

### Token transport — Bearer token everywhere

The Tabibu deployment model is one shared client app (`app.tabibu.org`) calling
many hospital backends (`nairobihospital.com`, `karenhospital.com`, …). HttpOnly
cookies cannot cross origins, so the browser would silently drop them on every
cross-origin request — making cookie-based auth fundamentally incompatible with
this architecture.

All platforms (web and native) use **`Authorization: Bearer <token>`** for every
authenticated request. The token arrives in the login response body:

```
POST /v1/account/login → { token, user, person, is_super_admin, privileges }
```

The backend also sets an HttpOnly cookie on the same response as belt-and-suspenders
for same-origin deployments, but the client never reads or relies on it.

**Web token storage** (`store/session-store.web.ts`):

- Token is written to `sessionStorage` under the key `tabibu-active-token`.
- `sessionStorage` survives page refreshes within the same tab but is cleared
  when the tab closes — active sessions survive accidental refresh; idle tabs
  require re-login.
- Token is loaded back on module init (`loadToken()`), so `isAuthenticated` and
  `activeToken` are restored without a server round-trip.
- CSRF is structurally impossible: `Authorization: Bearer` headers are never
  auto-attached by the browser (unlike cookies), so a cross-site form POST gains
  nothing.

**Native token storage** (`store/session-store.ts`):

- Token is stored via `expo-secure-store` (hardware-backed on device).
- Read back on app launch via the same live `getAuthToken` closure pattern.

**`getSessionClient` dual-cache** (`lib/api/session-client.ts`):
Two separate `Map<string, HttpClient>` caches — `authClients` (with `getAuthToken`)
and `anonClients` (login, health checks) — prevent a no-auth client created during
login from being returned for subsequent authenticated requests. Always pass
`getAuthToken: () => useSessionStore.getState().activeToken` to get the auth cache;
omit it (or pass nothing) for anonymous calls.

```ts
// authenticated — reads live token on every request
getSessionClient(url, {
  getAuthToken: () => useSessionStore.getState().activeToken,
});

// anonymous — login, health check
getSessionClient(url);
```

`signOut` fires `logout()` best-effort (not awaited) — clearing `sessionStorage`
and resetting store state is what actually ends the session; the server call just
clears the backend cookie for same-origin deployments.

### `useColorScheme` — dark/light mode

```ts
import { useColorScheme } from "@/hooks/use-color-scheme";

const dark = useColorScheme() === "dark";
```

Platform-split hook: native re-exports `useColorScheme` from `react-native`
directly; web (`use-color-scheme.web.ts`) defers to `'light'` until after
hydration to avoid SSR mismatches, then returns the real scheme. Always import
from `@/hooks/use-color-scheme` — never from `react-native` directly, so the
web hydration fix applies everywhere.

### `useThemeColor` — token-resolved color value

```ts
import { useThemeColor } from "@/hooks/use-theme-color";

const textColor = useThemeColor({ light: "#111", dark: "#eee" }, "text");
const iconColor = useThemeColor({}, "icon");
```

Resolves to the prop override if provided for the current scheme, otherwise falls
back to `Colors[scheme][colorName]` from [constants/theme.ts](constants/theme.ts).
Use when you need a JS string color for a `StyleSheet` or an SVG prop — for
`className`-based color tokens, use Uniwind (`text-foreground`, `bg-card`, etc.)
without this hook.

---

## 10. Animation System

All Reanimated animations **must** use presets from
[components/ui/animate.tsx](components/ui/animate.tsx). Never hardcode
durations, easing curves, or spring configs inline in component files.

Metro automatically resolves `animate.web.tsx` on web. The web variant drops
`.easing()` and `.springify()` calls that Reanimated web does not support —
you get consistent timing without warnings. Never import from
`react-native-reanimated` layout animation builders directly in component files.

```ts
import {
  entering,
  exiting,
  duration,
  springs,
  easing,
} from "@/components/ui/animate";
```

### Duration presets

| Key               | ms  | Use                                                           |
| ----------------- | --- | ------------------------------------------------------------- |
| `duration.fast`   | 150 | Micro-interactions: tooltips, small fades                     |
| `duration.ui`     | 180 | Shell transitions: sidebar width, content `paddingLeft` shift |
| `duration.normal` | 250 | Standard modal entry, page transitions                        |
| `duration.slow`   | 400 | Deliberate reveals: masked text, large overlays               |
| `duration.slower` | 600 | Progress fills, onboarding steps                              |

### Spring presets

```ts
// withSpring(value, springs.snappy)
springs.bouncy; // damping 12 / stiffness 150 — expressive
springs.snappy; // damping 18 / stiffness 250 — press feedback
springs.gentle; // damping 20 / stiffness 120 — subtle float
springs.stiff; // damping 26 / stiffness 350 — tight snap
springs.default; // damping 15 / stiffness 180 — balanced default
```

### Layout animation presets

```ts
// Entering
entering.fadeIn | fadeInUp | fadeInDown;
entering.slideInUp | slideInDown | slideInLeft | slideInRight;
entering.zoomIn | bounceIn | flipInX;

// Exiting
exiting.fadeOut | fadeOutUp | fadeOutDown;
exiting.slideOutUp | slideOutDown | slideOutLeft | slideOutRight;
exiting.zoomOut;
```

Usage in components:

```tsx
// Layout animations (Animated.View)
<Animated.View entering={entering.fadeInDown} exiting={exiting.fadeOutUp} />;

// Shared-value transitions
withTiming(value, { duration: duration.ui });
withSpring(1, springs.snappy);

// Staggered entrance
import { stagger } from "@/components/ui/animate";
paddingLeftSV.value = stagger(index);
```

> **Intentional exception:** `masked-text.tsx` runs
> `withTiming(10000, { duration: 10000 * 1000, easing: Easing.linear })` as a
> GLSL shader clock — this is a deliberate clock tick, not a UI transition, and
> is explicitly excluded from the preset rule.

---

## 11. Component Sourcing (mandatory lookup order)

Before writing a new component, follow this lookup order — **no exceptions**:

### Step 1 — Check `components/ui/`

If the component (or something adaptable) already exists, **use and extend it**.
Never duplicate: do not write a bespoke accordion, modal, chip, or list row when
the shared one exists. Prefer adding a prop over copy-pasting.

### Step 2 — Check [aniui.dev/docs](https://www.aniui.dev/docs)

AniUI ships 89+ components for Expo / React Native with TypeScript and dark-mode
support. Categories include: Button, Input, Card, Avatar, Badge, Skeleton,
Accordion, Tabs, Drawer, Bottom Sheet, Action Sheet, Dialog, Alert Dialog,
Tooltip, Command Menu, Data Table, Infinite List, Timeline, Carousel, Calendar,
Date Picker, Empty State, FAB, Toast, and more. If the component exists there,
port or adapt it rather than writing from scratch.

### Step 3 — Only then create from scratch

If neither source covers the need, build it — following the placement rules
below.

### Placing a new component

Every new UI primitive must live in its own folder under `components/ui/` with
an `index.ts` re-export:

```
components/ui/
  my-component/
    my-component.tsx        ← base implementation (or .native.tsx)
    my-component.web.tsx    ← web variant (if platform behaviour differs)
    index.ts                ← export { MyComponent } from "./my-component"
```

`index.ts` always points to the **unsuffixed** file name. Metro resolves the
platform suffix automatically at bundle time — no runtime `Platform.OS` branching
for structural differences.

### Platform splits

Use Metro's file extension resolution for web/native divergence. Never use large
`if (Platform.OS === 'web') { ... }` blocks for fundamentally different
implementations.

| Extension          | Resolved by Metro on      |
| ------------------ | ------------------------- |
| `.web.tsx`         | Web bundle                |
| `.native.tsx`      | iOS + Android             |
| `.tsx` (no suffix) | Fallback for any platform |

**Rule:** write the common/native behaviour in the unsuffixed file; override only
the platform-specific divergence in the suffixed file. Keep exports identical so
consumers never need to know which file was loaded.

Real examples in this codebase:

- `store/ui-store.ts` (native — uses `zustand/middleware` + AsyncStorage) /
  `store/ui-store.web.ts` (web — manual `localStorage`, no `import.meta`).
- `components/ui/animate.tsx` (native — cubic easing, springify) /
  `components/ui/animate.web.tsx` (web — duration-only, no unsupported modifiers).

---

## 12. Adding a new screen (the checklist)

1. Add the module to [lib/modules.ts](lib/modules.ts) (id, label, caslSubject,
   sfSymbol, routes, apiPrefix, group, quickAction). Access + sidebar + spotlight
   update automatically.
2. Create `app/(tabs)/<route>/index.tsx` (folder-based route) exporting a
   `ScreenLayout` with a `ScreenLayoutConfig` — declare the **one** `action`.
3. Operational screen → `quickActions`; admin/analytics → `summaryCards`.
4. Gate with `useScreenAccess(module)`.
5. Add it to the relevant department preset in
   [lib/departments.ts](lib/departments.ts) if it should be pinned by default.
6. Forms/orders → feed `DynamicForm` / `OrderPanel` a config; do not fork them.
7. If the screen has expandable rows, use `Accordion` + `AccordionItem`; do not
   build manual `useState` toggles.

---

## 13. Reference flow (the demo we build toward)

`Register patient` → `patients` + `persons` row → enqueue to `patient_queues`
(priority from triage) → **Triage** captures `vitals` (DynamicForm) → patient
shows `in_progress` → **Consult** writes `encounters` + notes
(`clinical_documents`) → **Orders** via `OrderPanel` (`orders`) → Lab/Pharmacy
fulfil → status advances stage-by-stage.

**Prototype state** lives in [store/clinic-store.ts](store/clinic-store.ts)
(zustand, seeded) — a `Stage` machine (`waiting → triage → ready_for_consult →
in_consult → completed`) so the flow is demoable without a backend. Entry points:
[Register](app/register.tsx) (the `action` on Patients/Triage) →
[Patients registry](<app/(tabs)/patients/index.tsx>) → [Triage queue](<app/(tabs)/triage/index.tsx>)
with `advanceStage`. Next: replace the inline register/vitals forms with the
config-driven `DynamicForm`, and consult orders with `OrderPanel`.

---

## 14. Extensions

Extensions are third-party or hospital-specific features distributed as standalone
binaries. The backend hosts and manages their process lifecycle; the frontend provides
a management UI and a mechanism to embed extension UIs inside WebViews.

### Files

| File                                | Purpose                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `app/(tabs)/extensions/index.tsx`   | Extension list screen (`ScreenLayout`)                                     |
| `app/(tabs)/extensions/[name].tsx`  | Extension detail / WebView wrapper                                         |
| `app/(tabs)/extensions/_layout.tsx` | Expo Router layout for the extensions subfolder                            |
| `store/extensions-store.ts`         | Zustand store — list, enable/disable, reload, remove, update config        |
| `lib/api/extensions.ts`             | API layer — typed functions over `HttpClient` for every extension endpoint |
| `types/extensions.ts`               | `Extension` interface — mirrors the backend's extension DB row shape       |

### `Extension` type (`types/extensions.ts`)

The `Extension` interface mirrors the backend's extension DB row. Key fields used by the
UI: `name`, `description`, `version`, `category`, `is_enabled`, `required_privilege`,
`has_ui`. Do not add fields here that don't exist in the backend response.

### `useExtensionsStore` (`store/extensions-store.ts`)

Follows the same pattern as all other domain stores:

- `getClient()` always reads the live token via `useSessionStore.getState().activeToken`
  (never snapshots it — `HttpClient` is memoized per URL).
- `fetchExtensions` unwraps the `ListResponse<Extension>` envelope (see "List response
  envelope" above) — `listExtensions` returns `{data, options}`, and the store keeps
  only `page.data` in `extensions` state. `options` (page meta, sort/filter fields) is
  unused until the screen has pagination UI.
- All mutation actions (`enableExtension`, `disableExtension`, `reloadExtension`,
  `removeExtension`, `updateConfig`) optimistically update local state after the API
  call succeeds.
- Error messages extracted via `SDKError.message`.

### Extension token flow (for WebView embedding)

An extension UI runs inside the extension's own HTTP server. The frontend fetches a
short-lived JWT before opening the WebView:

```
GET /v1/admin/extensions/:name/token  →  { token, expires_in, token_type }
```

The backend checks that the calling user holds the extension's `required_privilege`
before issuing the token. The token is then passed to the WebView as a query parameter
(`?token=<jwt>`) or `Authorization: Bearer` header; `ProxyUI` on the backend validates
it and reverse-proxies to the extension process.

Call `extensionsApi.getExtensionToken(client, name)` from `lib/api/extensions.ts` to
fetch the token. Do not cache it beyond the WebView session — the TTL is 1 hour.

### RBAC gating on the extensions screen

The extensions management screen is gated by `ManageExtensions` privilege. The
capability discovery endpoint (`GET /v1/capabilities`) is available to any authenticated
user — capabilities returned are already RBAC-filtered by the backend based on the
caller's privilege set. Do not apply an additional frontend privilege check on top of
what the backend already filters.

### API endpoint mapping (`lib/api/extensions.ts`)

| Function            | Method + Path                            |
| ------------------- | ---------------------------------------- |
| `listExtensions`    | `GET /v1/admin/extensions`               |
| `getExtension`      | `GET /v1/admin/extensions/:name`         |
| `setEnabled`        | `PUT /v1/admin/extensions/:name/enabled` |
| `reloadExtension`   | `POST /v1/admin/extensions/:name/reload` |
| `removeExtension`   | `DELETE /v1/admin/extensions/:name`      |
| `updateConfig`      | `PUT /v1/admin/extensions/:name/config`  |
| `getExtensionToken` | `GET /v1/admin/extensions/:name/token`   |

All calls go through the auth-cached `HttpClient` from `getSessionClient(url, { getAuthToken })`.
No `withCredentials` — the backend uses Bearer token auth on these routes.

---

## 15. Realtime & WebSockets

The backend (`Backend/tabibu-server`) exposes two WebSocket endpoints. Both use the
same `?token=` query-param auth pattern — a browser cannot set custom headers on a WS
handshake, unlike a normal HTTP request — so this is deliberately _not_ a new auth
mechanism to learn: pass the exact same token `session-store` already holds
(`activeToken`), the one sent as `Authorization: Bearer` on every REST call.

### `GET /v1/notifications/realtime/ws?token=<jwt>`

One connection for the whole app session — open it once after login (alongside, not
instead of, the existing REST flow) and keep it open for as long as the user is
signed in. It replaces push notifications while it's open (the backend stops sending
Expo push to a person with an active connection here — see the notifications module's
dispatch hierarchy), carries live data-update pushes so screens don't need to poll,
and will carry realtime audit-log pushes once audit logging itself ships.

**Every frame, both directions, is one JSON object:**

```json
{
  "type": "notification",
  "data": {
    /* shape depends on type */
  }
}
```

| `type`         | Direction | `data` shape                                                                                                                                                                                   |
| -------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `notification` | in        | `{ title, body, data? }` — same content a push notification would have carried                                                                                                                 |
| `update`       | in        | `{ module, action, params?, navigate?, data? }` — "this changed," refetch or patch local state; not every module publishes these yet                                                           |
| `audit_log`    | in        | `{ entity_table, row_id, action, performed_by?, data? }` — admin-only (server filters by privilege before sending); reserved, not populated until audit logging ships                          |
| `ping`         | out       | reserved — currently unused; the connection is bidirectional-ready but there is no client→server feature built on it yet (a candidate for later: user-to-user messaging over this same socket) |

The server also sends WebSocket protocol-level ping frames periodically for
keepalive — a standard WebSocket client library (including the platform's native
`WebSocket`) answers these automatically with no app code required.

**Privilege filtering happens server-side.** A connection only ever receives
`update`/`audit_log` messages the signed-in user's role is allowed to see — there is
nothing to filter or gate on the client for these two types.

**Reconnection is the client's responsibility.** The backend does not attempt to
resume a dropped connection — on close (network change, backgrounding, server
restart), reconnect with exponential backoff, the same pattern the REST layer's own
error handling already assumes. Missed `update`/`audit_log` events are not replayed;
a client should treat an initial connect (or a reconnect) as a cue to refetch whatever
screen data it cares about via the normal REST endpoints, then rely on the socket for
incremental updates from that point on.

### `GET /v1/admin/logs/ws?token=<jwt>`

Admin-only (`admin:logs:view`), page-scoped — open it only while the admin has the
system logs viewer open, close it when they navigate away. One connection for the
whole viewer session: it defaults to tailing the server's own unstructured log
(`tabibu-server.log`); switch to the structured JSON access log
(`tabibu-access.log`) by sending a plain text frame on the same connection —

```json
{ "file": "access" }
```

— no reconnect needed. On connect (and on every switch) the server sends up to 5 MB
of the selected file's tail as one frame, then streams newly appended bytes as
individual frames going forward. Frames from this endpoint are raw log bytes, not the
`{type, data}` envelope the primary realtime endpoint uses — this is a separate,
simpler protocol on purpose (see the backend's own `design.md` §15 for why it's a
second connection rather than folded into the first: fundamentally different traffic
shape — potentially high-volume raw lines vs. sparse structured events — and a
different lifecycle, page-scoped vs. whole-session).
