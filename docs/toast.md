# Toast

`components/ui/toast` renders every toast as a custom iOS-style
notification card (squircle icon/avatar, title + message, optional
timestamp, inline or grid actions, expandable rich content) on top of
`sonner` (web) and `sonner-native` (native) — via each library's own
`toast.custom(...)` escape hatch. Every call site uses the same API
regardless of platform.

```ts
import { toast } from "@/components/ui/toast";
```

`<Toaster />` is already mounted once in `app/_layout.tsx` — nothing to
add per-screen. Positioning is platform-fixed: top-right on web,
top-center on native (matching real native notification placement).

## Basic usage

```ts
toast("Reminder", { description: "Optional description text." });
toast.success("Saved", { description: "Changes saved." });
toast.error("Upload failed", { description: err.message });
toast.warning("Unsaved changes");
toast.info("New version available");
toast.loading("Working..."); // duration: Infinity by default
toast.dismiss(id); // or toast.dismiss() to clear all
```

## Options (`ToastOptions`, second argument to every method above)

| Field | Type | Default | Notes |
|---|---|---|---|
| `id` | `string \| number` | auto | Reuse an id to update an existing toast in place. |
| `description` | `string` | — | |
| `duration` | `number` | library default | `Infinity` disables auto-dismiss. |
| `showIcon` | `boolean` | `true` | Set `false` to hide the variant icon entirely. |
| `icon` | `string` (SF Symbol name) | — | Overrides the variant's default icon. |
| `image` | `{url?, name?, icon?}` | — | Takes priority over `icon`/variant icon — see below. |
| `date` | `boolean` | `false` | Shows a timestamp (time of creation) top-right. |
| `actions` | `ToastAction[]` | — | See "Actions" below. |
| `action` / `cancel` | `ToastAction` | — | sonner's own singular shape — still supported for zero-diff compatibility with existing call sites; merged into `actions` internally. |
| `content` | `(isOpen: boolean) => ReactNode` | — | See "Rich content" below. |
| `dismissible` | `boolean` | `true` | |
| `invert` | `boolean` | — | |
| `onDismiss` / `onAutoClose` | `(id) => void` | — | |

## Actions

```ts
toast.error("Upload failed", {
  action: { label: "Retry", onClick: () => retryUpload() },
});
```

- **Exactly one action**: renders as a small capsule button at the
  center-right of the card.
- **`showButton: false`** (only meaningful with exactly one action): no
  button renders — the *entire card* becomes tappable instead, firing that
  action's `onClick`.
  ```ts
  toast.warning("Unsaved changes", {
    action: { label: "Discard", showButton: false, onClick: discardDraft },
  });
  ```
- **2+ actions**, or any actions alongside `content`: render as a
  separate rounded button grid below the card (2 side-by-side, 3+
  stacked) — only visible once `content` is expanded, when `content` is
  set.

## Image

```ts
toast("New message", { image: { url: person.photo_url, name: fullName } });
```

Resolution order: `url` (via `Avatar`, which itself falls back to
initials on load failure) → `name` alone (initials only) → `icon` (a
plain icon in the leading squircle). See `store/patients-store.ts`'s own
patient-update toast for a real example.

## Rich content

```ts
toast("Order #4821", {
  description: "3 items",
  content: (isOpen) => <OrderDetails open={isOpen} />,
  actions: [
    { label: "Approve", onClick: approve },
    { label: "Reject", onClick: reject },
  ],
});
```

`content` is a function, not a plain node — it's only *called* (and its
returned tree only mounted) once the user taps "Show More" to expand the
card; collapsing ("Show Less") unmounts it again. This means a content
component that fetches its own data in a `useEffect` only fires that
fetch on first open, not on toast creation, and gets normal
unmount-driven cleanup when collapsed. See
`components/examples/toast-examples.tsx`'s `LazyOrderDetails` for a
worked example.

## Promise

```ts
await toast.promise(uploadFile(file), {
  loading: "Uploading...",
  success: "Uploaded",
  error: (err) => `Upload failed: ${err.message}`,
});
```

Shows a loading card immediately, then updates the *same* card to
success/error once the promise settles — `success`/`error` can be a
string or a function of the resolved value/thrown error.

## Progress

For an operation that reports incremental progress (e.g. a file upload)
rather than a single await/settle:

```ts
const id = "upload-1";
toast.progress("Uploading video.mp4", {
  id,
  value: 42, // 0-100
  onPromisePaused: () => pauseUpload(),
  onPromiseResumed: () => resumeUpload(),
  onPromiseCancelled: () => { cancelUpload(); toast.dismiss(id); },
});
// ...call again with the same id as value changes:
toast.progress("Uploading video.mp4", { id, value: 68, ... });
```

Renders a circular progress ring (styled after iOS AirDrop) in place of
the leading icon/avatar, with a center pause/resume button; a cancel
button fades in once paused. The card's pause/cancel state is purely
optimistic (no ack round-trip) — your callbacks are responsible for
actually pausing/cancelling the real operation. See
`components/examples/toast-examples.tsx`'s `runFakeUploadExample` for a
worked example.

## Native-only

`toast.wiggle(id)` nudges an existing toast (e.g. to draw attention
before it auto-dismisses) — a no-op on web, since sonner has no
equivalent.

## Not supported

Only options present in **both** `sonner` and `sonner-native` are
exposed. Platform-only library features (web's `expand`/`dir`/`hotkey`,
native's `autoWiggleOnUpdate`, per-call `swipeToDismissDirection`) aren't
part of this API — the Toaster's own swipe-to-dismiss direction is fixed
(`"up"` on native) inside `components/ui/toast/toaster.tsx`.
