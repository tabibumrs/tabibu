# Tabibu — Design

How Tabibu looks and feels. Rules, not essays: follow them, and match what
exists before inventing anything. Companion docs:
[data-rendering.md](data-rendering.md) (how records, lists, sheets and
navigation are rendered) and [architecture.md](architecture.md) (stores, API,
auth, realtime).

Reference: the Revolut case study in
[references/case-study/](references/case-study/); current app screenshots in
[references/current/](references/current/).

## Principles

1. **Config over code.** A new screen is a `ScreenLayoutConfig`, a new form a
   `FormDefinition`, a new record view a read-only `DynamicForm` config. Never
   fork a shared component for one screen.
2. **Calm surfaces, decisive accents.** Neutral surfaces; the primary colour
   marks the one primary action, the active state, and actionable values.
3. **Space separates, lines don't.** No divider lines between rows — group
   with rounded surfaces and spacing (see *Surfaces*).
4. **One clear primary action** per screen/sheet. Everything else is
   secondary, in a menu, or an inline value action.
5. **Simple to adopt.** Plain language, 44pt minimum tap targets, obvious
   affordances. Clinic staff are not power users.
6. **One app, every width.** Same components adapt phone → desktop via
   `useBreakpoint` and Uniwind `md:`/`lg:`. Never two implementations.

## Colour

Tokens only — never hex in components ([global.css](../global.css),
[lib/theme.ts](../lib/theme.ts)). The accent is user-selectable (Appearance).

| Token | Use |
|---|---|
| `primary` / `primary-foreground` | Primary action, active state, actionable values (copy, link, edit glyphs) |
| `background`, `card`, `muted` | App, raised surface, inset/group surface |
| `foreground`, `muted-foreground` | Values, labels |
| `danger` `warning` `success` `info` `neutral` (+ `-soft`) | **Clinical status only**, meaning-bound to schema enums — never decorative |

Status renders through `StatusPill` (soft bg + coloured text + dot). Saturated
fills are for primary actions only.

## Typography

One font family everywhere (system stack). No monospace in app UI — use
`tabular-nums` where digits must align. Monospace is reserved for raw machine
text (the admin log console).

| Role | Class |
|---|---|
| Screen title | `text-2xl font-bold` (header) |
| Section heading | `text-lg font-semibold`, **sentence case**, optional ⓘ hint |
| Row title / value | `text-base` (`font-medium` titles) |
| Label, subtitle, caption | `text-sm`/`text-xs text-muted-foreground` |
| Headline figure | `text-5xl font-bold tracking-tight tabular-nums` (DetailHero) |

No uppercase-tracking overlines. Identifiers (bill/order numbers) are plain
values in a row, usually `copyable`.

## Surfaces, radius, spacing

- Spacing scale 4/8/12/16/24/32; default gap `gap-3`, row padding
  `px-4 py-3.5`, card padding `p-4`/`p-5`.
- Groups/cards `rounded-3xl` + `border-continuous`; inner trays `rounded-2xl`;
  pills/chips/avatars `rounded-full`.
- Grouped content sits on `bg-card` (lists) or `bg-muted/80` (read-only form
  boxes inside sheets). Elevation is the surface itself — no hairline borders,
  no shadows except the command palette.
- **Glass** (`components/ui/glass`) for floating chrome only: sheet header
  buttons, tab/filter strips, the tab bar, summary cards. Never animate a
  Glass's opacity (it stops rendering) — scale or move it instead.

## Icons

- SF Symbols via `IconSymbol`.
- **Plain glyphs** (no background) for settings and navigation rows.
- **Badge circles** (`ListRow iconVariant="badge"`) only for entities and
  categories — payment methods, accounts, modules.
- A lone action is its icon (pencil, copy), never a one-item menu or a text
  button. Icon-only controls always set `accessibilityLabel`.

## Motion

- All Reanimated timing/springs/layout animations come from
  [components/ui/animate.tsx](../components/ui/animate.tsx) (`duration`,
  `easing`, `springs`, `entering`, `exiting`) — never inline values.
- **Screen transitions:** push slides from the right (root Stack
  `slide_from_right`, full-screen swipe back). A card/tile opening its own
  detail uses zoom (`Link.AppleZoom`, iOS 18+; other platforms slide).
- **Inside a sheet:** pages slide horizontally (push right, back left).
- **Scroll-linked:** the header collapses with scroll; the mobile title scales
  down (`MOBILE_MIN_SCALE`) and summary cards shrink into a pill row the same
  way — always transforms driven on the UI thread, never React renders.
- iOS 26+ opt-in pilot: `ScreenLayoutConfig.nativeChrome` renders title/back/
  actions as the native glass bar so they morph between screens of the same
  native stack (on: Settings, Appearance).

## Interaction

- **Haptics:** controls render on `HapticPressable`, haptic off by default.
  Fire only for consequential actions (sign-in, final submit, destructive
  confirm, profile switch).
- **Filters & tabs:** `FilterStrip` — selection flips in the press frame, the
  heavy change runs after (see data-rendering.md).
- **Feedback:** toasts (`components/ui/toast`) and `Alert` render above sheets
  (`TopLayer`). Validation errors show inline, not only in a toast.
- **Empty states:** one plain sentence in `text-muted-foreground`, never a
  blank panel.
- **Dates:** absolute ("Oct 24, 2026, 12:47"), relative where it helps
  ("ran 4 min ago").

## Accessibility

Every icon-only control has `accessibilityLabel`; active tabs/filters set
`accessibilityState={{ selected }}`; switches and rows are reachable as
single elements; text respects Dynamic Type (chart axes cap their scale).

## Building components

1. Check `components/ui/` (and `components/<module>/`) — extend with a prop
   rather than copying.
2. Check [aniui.dev/docs](https://www.aniui.dev/docs) — port before writing.
3. Only then create, in `components/ui/<name>/` with an `index.ts`.

Platform differences use Metro extensions (`.ios.tsx`, `.android.tsx`,
`.web.tsx`), never large `Platform.OS` branches. Files `kebab-case.tsx`,
components `PascalCase`, styling via Uniwind `className` + `cn()`;
`StyleSheet`/Reanimated only for measured or animated values.
