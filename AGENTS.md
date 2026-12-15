# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Docs

Read before writing any component, screen or store:

- [docs/design.md](docs/design.md) — visual and interaction rules (colour,
  type, surfaces, icons, motion, accessibility, component sourcing).
- [docs/data-rendering.md](docs/data-rendering.md) — sheets vs screens,
  navigation (`nav.*`, `sheets.*`), record views, rows, filters, screens.
- [docs/architecture.md](docs/architecture.md) — folders, stores, API layer,
  auth/permissions, forms/sheet registries, realtime.

Key rules:

- All Reanimated animations use presets from `components/ui/animate.tsx`.
- Before a new component: check `components/ui/` → https://www.aniui.dev/docs → only then create, in `components/ui/<name>/` with an `index.ts`.
- Platform splits use Metro file extensions (`.ios.tsx` / `.android.tsx` / `.web.tsx`), not `Platform.OS` branches for structural differences.
- No divider lines between rows; one font (no monospace in app UI); a lone action renders as its icon.
- Cross-module detail screens are pushed with `nav.*` (root stack); record quick-reads open with `sheets.open`.
