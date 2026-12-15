# Tabibu — Data rendering & navigation

How records, lists, sheets and screens are put together. Visual rules live in
[design.md](design.md); stores/API in [architecture.md](architecture.md).

## Choosing the surface

| The user wants to… | Use |
|---|---|
| Glance at / act on one record (a bill, a job) | **Sheet page** — `sheets.open(id, params)` |
| Go one level deeper *within* that sheet (Record payment, Get help, all items) | **In-sheet push** — `useSheet().push(id, params)` |
| Work in a record across many tabs (a patient chart) | **Pushed screen** — `nav.patient(id)` etc. |
| Fill a short form | Sheet form (`presentation: "sheet"`) via `forms.open()` |
| Fill a long, standalone form | Screen form (default) via `forms.open()` |

Back always returns to where the user was: screens pop, sheet pages pop, a
screen pushed from a sheet returns to the still-open sheet.

## Navigation

- Cross-module detail screens live on the **root stack**, above the tabs:
  `app/{patients,persons,billing,orders,inventory}/[id].tsx` (same URLs). Push
  them only through [lib/navigation.ts](../lib/navigation.ts):
  `nav.patient(id, name?)`, `nav.person`, `nav.bill`, `nav.order`,
  `nav.inventoryItem`. They push over whatever is on screen, from any tab or
  sheet. Never hand-build `router.push({ pathname: "/patients/[id]" })`.
- Each root detail route is wrapped in `withSheetHost` (its own global sheet).
- Tab-only drill-downs (settings sub-pages, admin/logs, extensions/[name])
  stay in their tab's Stack.
- The tab bar remembers each tab's last *in-tab* path only — a root detail
  screen never becomes a tab's resume point.

## Global sheets

One sheet per screen context, owned by `SheetHost`
([components/sheets/sheet-host.tsx](../components/sheets/sheet-host.tsx)) —
mounted in the tabs shell, the auth stack and every root detail screen. It
renders the top of a page stack (`sheetStacks` in [store/ui-store.ts](../store/ui-store.ts)).

```ts
// a page — one file, registers itself (imported from components/sheets/pages)
registerSheet({ id: "billing.bill", Page: BillSheetPage });

function BillSheetPage({ params }: SheetPageProps<{ billId?: string }>) {
  const sheet = useSheet();            // push / replace / back / popTo / close / navigate
  useSheetChrome({                     // the sheet's chrome, declared by the page
    actions: [{ key: "pay", label: "Record payment", icon: "creditcard",
                primary: true, onPress: () => forms.open("billing.record-payment", …) }],
    menu: [{ key: "page", label: "Open full page", icon: "…", onSelect: () => nav.bill(id) }],
  });
  return <BillView … />;
}

sheets.open("billing.bill", { billId: "42" }); // from anywhere
```

- **Chrome:** a record page has no `title` — its identity is the
  `DetailHero`. Sub-pages ("Get help") set a `title`. One `primary` action
  max; secondary verbs go in `menu`.
- **Forms are pages.** `forms.open()` pushes a sheet form onto the open sheet
  (or opens it). Each step is its own page — Next pushes, Back pops — all
  reading the same draft (draft-store), so the form always knows its step.
  Finishing returns to the page that opened it.
- **Sheet → screen:** `nav.*`/`sheet.navigate(href)` push over the sheet; it
  hides with its screen (iOS via the patched react-native-screens, Android
  natively, web by re-presenting on focus) and is there on Back.
- Params are strings (`SheetParams`); load data inside the page.
- Thin openers keep call sites readable: `billSheet.open(id)`,
  `profileSheet.open({ step })`.

## Record views: DetailHero + read-only DynamicForm

A record reads as a centred **hero** then **untitled grouped boxes** of
label/value rows (Revolut's transaction). Shared by its sheet page and its
screen — e.g. [components/billing/bill-view.tsx](../components/billing/bill-view.tsx).

`DetailHero` ([components/ui/detail-hero](../components/ui/detail-hero)):
`media` (Avatar), `title` (who/what, `onTitlePress` → `nav.*`), `amount`
(Price) or `value`, `caption` (date), `status`.

Read-only `DynamicForm` (`readOnly`, or per field `readOnly`):

| Field option | Effect |
|---|---|
| `section` | Grouping key — consecutive fields share one box. **Not shown.** |
| `sectionTitle`, `sectionHint` | Optional heading (+ ⓘ) above a box — only when the grouping isn't obvious |
| `format` | `currency` · `date` · `datetime` · `status` · `number` |
| `layout` | `inline` (label left, value right — default) · `stacked` (auto for long values, textareas, copy/edit rows) |
| `copyable`, `copyValue` | Tinted value + trailing copy glyph, toasts "Copied" |
| `onEdit` | Trailing pencil (stacked) — caller opens the editor |
| `action: {label, icon, onPress}` | Tinted value with leading glyph (Download, a linked account) |
| `valueIcon`, `media` | Glyph / image before a plain value |
| `previousValue` | Struck-through earlier value before the current one |
| `type: "link"` + `onPress` | Whole row is a navigation row with a chevron ("See all", "Get help") |
| `caption`, `emphasis` | Muted second line; semibold total line |

Booleans stay live Switches. Never put a record's identifier in a heading —
it's a (copyable) row.

## Lists and rows

- **`ListGroup` / `ListRow`** ([components/ui/list-row](../components/ui/list-row)) —
  the one row shape for settings, navigation, choices and dashboard links:
  leading glyph (`iconVariant="badge"` for entities) or `media`, `title`,
  wrapping `subtitle`, one trailing element (`value`, switch, chevron via
  `href`/`onPress`, `accessory`, `expandable` children on an inset surface),
  `selected`, `destructive`. `SettingsSection`/`SettingsRow` are thin wrappers.
- **`DataRow`** ([components/ui/data](../components/ui/data)) for record lists
  (FlashList via `ScreenLayoutFlashList`): config-driven fields, an expandable
  tray for overflow fields, `DataActions` (primary actions as text links on
  md+, the rest behind ⋯; a lone action renders as its icon). No dividers —
  cards on md+, spacing on phones.
- **`DataInfoCard`** — a titled block of one object's fields with optional
  inline editing; the title sits above its surface.
- Loading: `DataSkeletonRow` / `Skeleton`. Empty: `DataEmptyState`.

## Filters and tabs

`FilterStrip` ([components/ui/filter-strip](../components/ui/filter-strip)):

- `variant="pill"` — plain labels, the selected one in a sliding glass
  capsule (simple list filters, month switchers).
- `variant="segment"` — the strip in a glass bubble, selected on a sliding
  primary fill (screen tabs via `ScreenTabStrip`, command-menu groups, log
  file switch). `bare` when the caller draws the bubble.
- Options take `count`, `icon`, `media`. Selection is local and instant; the
  caller's `onChange` runs in a transition. Auto-centres the selection.
- Complex filtering (many fields, sort) goes in the screen's filter sheet
  (`ScreenLayoutConfig.filters`) — rows, not pills.

## Screens

Every screen is `ScreenLayout` / `ScreenLayoutTabs` fed a `ScreenLayoutConfig`
(`module`, `title`, `subtitle`, `actions`, `search`, `headerExtra`,
`summaryCards`, `tabs`, `filters`, `showBack`, `nativeChrome`, …):

- Gate with `useScreenAccess(module)`; actions with `useCan`.
- The header collapses on scroll; `summaryCards` (per tab allowed) shrink into
  a scrollable glass pill row under the title. Cards with per-second figures
  use `useLive` so ticks re-render only the card.
- Bodies are `ScreenLayoutScrollView` / `ScreenLayoutFlashList` (required for
  the collapsible header on native and the overlay header on web).
- Expandable rows use `Accordion`/`Collapsible`, never ad-hoc toggles.

## Adding a screen

1. Register the module in [lib/modules.ts](../lib/modules.ts).
2. List screen in `app/(tabs)/<module>/index.tsx`; a cross-module detail in
   `app/<module>/[id].tsx` (+ `nav.<thing>` and `withSheetHost`).
3. Record quick-read → a sheet page in `components/sheets/pages/`.
4. Forms → a `FormDefinition` in `lib/forms/<module>/`; open with `forms.open`.
5. Rows → `DataRow` / `ListRow`; record views → `DetailHero` + read-only
   `DynamicForm`; filters → `FilterStrip`.
