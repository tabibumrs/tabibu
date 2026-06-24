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

| Token | Value | Use |
|---|---|---|
| `primary` | **Violet 600 `#7C3AED`** | The one primary action, active nav, focus ring |
| `primary` hover/pressed | `#6D28D9` | Hover / active depth |
| `accent` (soft brand) | `#F5F3FF` | Selected-row tint, soft chips, hover bg |
| `primary-foreground` | `#FFFFFF` | Text/icon on purple |

**Rule:** at most one purple primary button per view. Everything else is
`secondary`, `outline`, or `ghost`. Purple is a signal, not a decoration.

### Clinical status tokens (meaning-bound — never reuse for decoration)

These map directly to schema enums so a status renders identically everywhere.

| Token | Color | Maps to enum value(s) |
|---|---|---|
| `danger` / `emergency` | red `#DC2626` | `triage_priority='emergency'`, `obs_interpretation='critical'`, `is_critical` |
| `warning` / `urgent` | amber `#D97706` | `triage_priority='urgent'`, `obs_interpretation in (high,low,abnormal)` |
| `success` / `routine` | green `#16A34A` | `triage_priority='not_urgent'`, `order_status='completed'`, `obs_interpretation='normal'`, `payment_status='paid'` |
| `info` / `in-progress` | blue `#2563EB` | `order_status='in_progress'`, `encounter_status='ongoing'` |
| `neutral` / `new` | zinc `#52525B` | `order_status='ordered'`, "New" patient, drafts |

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

| Role | Class | Notes |
|---|---|---|
| Screen title | `text-2xl font-bold` | One per screen, in the hero top bar |
| Section heading | `text-lg font-semibold` | Card titles |
| Body | `text-sm` / `text-base` | Default content |
| Label / overline | `text-xs font-semibold uppercase tracking-wider text-muted-foreground` | Field labels, section overlines, table headers |
| Data / numeric | `font-mono` for IDs, codes, vitals | e.g. `ORT-10483`, `BP 120/80` |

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

| Screen | Quick action |
|---|---|
| Patients | New Patient |
| Triage | Check Vitals → (select patient) |
| Consults / Clinical Ops | Start Consultation |
| Laboratory | (worklist; results entry inline) |
| Pharmacy | New Dispense |

If the action needs a patient first, it opens the **spotlight in patient-select
mode**, then routes into the form.

### 5.6 Dashboard = quick actions, **no stats**

The default dashboard is a grid of **quick-action buttons**, not metric cards.
**Stats/summary cards appear only in the Admin dashboard.** Use `quickActions`
on operational screens; reserve `summaryCards` for admin/analytics.

---

## 6. Components (build on what exists)

> **Mandatory lookup order before writing any new component — see §10.**

| Component | Path | Notes |
|---|---|---|
| Button | [button](components/ui/button/button.tsx) | `variant`: default(purple)/secondary/outline/ghost/destructive/link. One `default` per view. |
| Select | [select](components/ui/select/select.tsx) | Dropdowns, filters |
| Tooltip | [tooltip](components/ui/tooltip/tooltip.tsx) | Rail labels when collapsed |
| Command menu | [command-menu](components/ui/command-menu/command-menu.tsx) | Patient-select spotlight; list & grid layouts |
| **Accordion** | [accordion](components/ui/accordion/accordion.tsx) | Expandable rows. `trigger` prop accepts `ReactNode`. If the trigger needs expand state, make it a component and call `useAccordionItem()` (re-exported from the same file) inside it. Never build a manual toggle accordion. |
| Grid | [grid](components/ui/grid/grid.tsx) | Responsive auto-columns |
| AdaptiveView | [adaptive-view](components/ui/adaptive-view/adaptive-view.tsx) | Glass/blur surface |
| **StatusPill** | [status-pill](components/ui/status-pill/status-pill.tsx) | Feed any schema enum → token + dot + label. `size="sm"` for dense rows. Use everywhere. |
| **FilterPills** | [filter-pills](components/ui/filter-pills/filter-pills.tsx) | The All/Active/New… list filter row |
| **AppLauncher ("Apps")** | [app-launcher](components/ui/app-launcher/app-launcher.tsx) | Hero top-right; add/remove modules from the sidebar (stars) |
| **SearchModal** | [search](components/search/index.tsx) | Shell search button target. Module navigation + inline star toggles. Items sourced from `MODULE_REGISTRY` filtered by CASL; `useUIStore` drives starred state. |
| **Avatar** | [clinic/avatar](components/clinic/avatar.tsx) | Initials on muted circle |
| **PatientHeaderCard** | [clinic/patient-header-card](components/clinic/patient-header-card.tsx) | Patient identity card (detail/triage/consult) |
| **PatientPicker** | [clinic/patient-picker](components/clinic/patient-picker.tsx) | Spotlight-as-patient-search for Add-to-queue / triage intake |
| **PatientRow / QueueRow / OrderRow** | [clinic/](components/clinic/) | Registry, queue, and order/worklist rows |
| **DynamicForm** | [dynamic-form](components/ui/dynamic-form/dynamic-form.tsx) | Config-driven form engine — see below |
| **OrderAccordion** | [clinic/order-accordion](components/clinic/order-accordion.tsx) | Expandable order row → `Accordion` + `AccordionItem` + `OrderTrigger` (calls `useAccordionItem()`) |
| **RecordVitalsModal** | [clinic/record-vitals-modal](components/clinic/record-vitals-modal.tsx) | Hosts the vitals DynamicForm + optional queue move |

### DynamicForm — the config-driven engine (built)

[DynamicForm](components/ui/dynamic-form/dynamic-form.tsx) renders a form from a
field-config array (`{ key, label, type, required, options, unit, half }`),
mirroring `*_attribute_type` rows. `type` maps to `attr_datatype_enum`
(`text|number|textarea|select|segmented|date`). One engine; the form is a
config file — e.g. [lib/forms/vitals.ts](lib/forms/vitals.ts) (`VITALS_FIELDS`
echoes the `vitals` columns). Add a form by adding a config, not a component.

### Chart workspace (built)

The patient chart has a **fixed right rail + an Actions menu** that drive
slide-in **`WorkspacePanel`**s (the OpenMRS Order-basket / Visit-note /
Clinical-forms pattern). UI state lives in
[store/chart-workspace.ts](store/chart-workspace.ts) so both the hero "Actions"
button and the rail drive it. Panels:

- **Order Basket** ([order-basket-panel](components/clinic/workspace/order-basket-panel.tsx))
  — Drug + Lab sections; Add → DynamicForm `orderFields(kind)`
  ([lib/forms/orders.ts](lib/forms/orders.ts)) → basket → Sign and close →
  `addOrder`. This is the **OrderPanel**.
- **Visit Note** ([visit-note-panel](components/clinic/workspace/visit-note-panel.tsx))
  — DynamicForm (`VISIT_NOTE_FIELDS`) → `addVisitNote`.
- **Clinical Forms** ([clinical-forms-panel](components/clinic/workspace/clinical-forms-panel.tsx))
  — template list ([lib/forms/clinical.ts](lib/forms/clinical.ts) `CLINICAL_FORMS`)
  → DynamicForm. A clinical form is just a named field config.

> When a screen's hero `action` needs local state (open a menu/panel), build the
> `ScreenLayoutConfig` **inside** the component (see triage & patient detail),
> or drive it from a small UI store like `chart-workspace`.

### Still to build (same pattern)

- **`DataTable`** — config-driven columns; check [aniui.dev/docs](https://www.aniui.dev/docs)
  first (AniUI ships a `DataTable` component). Reuse the rail icon set inline
  with text labels (icons alone never label a column).
- Persist clinical-form submissions (currently demo-close); diagnosis search
  backed by `concept_answers`.

---

## 7. Patterns & Conventions

- **Avatars:** initials on `muted` circle until `photo_url` exists.
- **Empty states:** plain sentence in `text-muted-foreground` (e.g. "No recent
  orders found."), never a blank panel.
- **Dates:** absolute + relative ("Jun 22, 2026 · 2 days ago"). `Never` in italic
  when null.
- **Forms:** label overline (§3) above input; required marked; one primary submit
  + a quiet "Save Draft". Validation inline, not on a toast only.
- **Tap targets:** min 44×48 (buttons already enforce `min-h-12`).
- **Accessibility:** every icon-only control has `accessibilityLabel`; active nav
  sets `accessibilityState={{ selected }}`.
- **Naming:** files `kebab-case.tsx`; components `PascalCase`; one component per
  folder with `index.ts` re-export (match existing `components/ui/*`).
- **Styling:** Uniwind `className` for layout/color; `StyleSheet`/Reanimated only
  for measured/animated values. Use `cn()` from [lib/utils.ts](lib/utils.ts).
- **Animations:** all Reanimated usage **must** import from
  `@/components/ui/animate` — see §9. Never hardcode durations or spring configs
  inline.
- **New components:** follow the mandatory lookup order in §10 before writing
  anything new.

---

## 8. Hooks Reference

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

| Helper | Signature | Use |
|---|---|---|
| `is(bp)` | `(bp: Breakpoint) => boolean` | Single breakpoint gate — `is('lg')` |
| `select(map)` | `(values: Partial<Record<BreakpointOrBase, T>>) => T` | Cascade the largest matching key, like Tailwind — `select({ xs: 1, md: 2, lg: 3 })` |

**Rule:** use Uniwind `md:` / `lg:` prefixes in `className` strings; reach for
`useBreakpoint` only when you need a JS value (e.g. column count, StyleSheet
dimension, conditional render).

```tsx
// className — prefer this
<View className="flex-col md:flex-row" />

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

Available actions: `"view" | "create" | "update" | "delete"` (defined in
[lib/ability.ts](lib/ability.ts) `AppActions`).

### `useScreenAccess` — module-level screen guard

```ts
import { useScreenAccess } from "@/hooks/use-screen-access";

const allowed = useScreenAccess("laboratory");
if (!allowed) return <Redirect href="/" />;
```

Calls `useCan("view", MODULE_SUBJECT[module])`. Every screen must call this at
the top and redirect (or return null) when `false`. The module registry +
`MODULE_SUBJECT` map drive this automatically — no per-screen subject strings.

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

## 9. Animation System

All Reanimated animations **must** use presets from
[components/ui/animate.tsx](components/ui/animate.tsx). Never hardcode
durations, easing curves, or spring configs inline in component files.

Metro automatically resolves `animate.web.tsx` on web. The web variant drops
`.easing()` and `.springify()` calls that Reanimated web does not support —
you get consistent timing without warnings. Never import from
`react-native-reanimated` layout animation builders directly in component files.

```ts
import { entering, exiting, duration, springs, easing } from "@/components/ui/animate";
```

### Duration presets

| Key | ms | Use |
|---|---|---|
| `duration.fast` | 150 | Micro-interactions: tooltips, small fades |
| `duration.ui` | 180 | Shell transitions: sidebar width, content `paddingLeft` shift |
| `duration.normal` | 250 | Standard modal entry, page transitions |
| `duration.slow` | 400 | Deliberate reveals: masked text, large overlays |
| `duration.slower` | 600 | Progress fills, onboarding steps |

### Spring presets

```ts
// withSpring(value, springs.snappy)
springs.bouncy   // damping 12 / stiffness 150 — expressive
springs.snappy   // damping 18 / stiffness 250 — press feedback
springs.gentle   // damping 20 / stiffness 120 — subtle float
springs.stiff    // damping 26 / stiffness 350 — tight snap
springs.default  // damping 15 / stiffness 180 — balanced default
```

### Layout animation presets

```ts
// Entering
entering.fadeIn | fadeInUp | fadeInDown
entering.slideInUp | slideInDown | slideInLeft | slideInRight
entering.zoomIn | bounceIn | flipInX

// Exiting
exiting.fadeOut | fadeOutUp | fadeOutDown
exiting.slideOutUp | slideOutDown | slideOutLeft | slideOutRight
exiting.zoomOut
```

Usage in components:

```tsx
// Layout animations (Animated.View)
<Animated.View entering={entering.fadeInDown} exiting={exiting.fadeOutUp} />

// Shared-value transitions
withTiming(value, { duration: duration.ui })
withSpring(1, springs.snappy)

// Staggered entrance
import { stagger } from "@/components/ui/animate";
paddingLeftSV.value = stagger(index);
```

> **Intentional exception:** `masked-text.tsx` runs
> `withTiming(10000, { duration: 10000 * 1000, easing: Easing.linear })` as a
> GLSL shader clock — this is a deliberate clock tick, not a UI transition, and
> is explicitly excluded from the preset rule.

---

## 10. Component Sourcing (mandatory lookup order)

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

| Extension | Resolved by Metro on |
|---|---|
| `.web.tsx` | Web bundle |
| `.native.tsx` | iOS + Android |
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

## 11. Adding a new screen (the checklist)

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

## 12. Reference flow (the demo we build toward)

`Register patient` → `patients` + `persons` row → enqueue to `patient_queues`
(priority from triage) → **Triage** captures `vitals` (DynamicForm) → patient
shows `in_progress` → **Consult** writes `encounters` + notes
(`clinical_documents`) → **Orders** via `OrderPanel` (`orders`) → Lab/Pharmacy
fulfil → status advances stage-by-stage.

**Prototype state** lives in [store/clinic-store.ts](store/clinic-store.ts)
(zustand, seeded) — a `Stage` machine (`waiting → triage → ready_for_consult →
in_consult → completed`) so the flow is demoable without a backend. Entry points:
[Register](app/register.tsx) (the `action` on Patients/Triage) →
[Patients registry](app/(tabs)/patients/index.tsx) → [Triage queue](app/(tabs)/triage/index.tsx)
with `advanceStage`. Next: replace the inline register/vitals forms with the
config-driven `DynamicForm`, and consult orders with `OrderPanel`.
