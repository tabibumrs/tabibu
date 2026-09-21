# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Design System

Read [design.md](design.md) before writing any component or screen. It is the
single source of truth for layout, color, animation, and component conventions.
Key rules enforced there:

- All Reanimated animations must use presets from `components/ui/animate.tsx` (§10).
- Before writing a new component: check `components/ui/` → then https://www.aniui.dev/docs → only then create from scratch (§11).
- New UI primitives live in `components/ui/<name>/` with an `index.ts` re-export.
- Platform splits use Metro file extensions (`.web.tsx` / `.native.tsx`), not runtime `Platform.OS` branches for structural differences.
