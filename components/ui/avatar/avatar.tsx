import { useFileSource } from "@/lib/media/source";
import { Avatar as PanelAvatar, type AvatarSize } from "./panelui-avatar";

export interface AvatarProps {
  given?: string;
  family?: string;
  /** Named bucket (sm/md/lg/xl, from AVATAR_SIZE_POINTS) or an explicit
   * pixel diameter. @default "md" */
  size?: AvatarSize;
  className?: string;
  /** Attempts to load this as the avatar image, falling back to initials
   * on a missing URL or a load error. */
  photoUrl?: string;
  /** @default 999 — past half of `size`, which always reads as a full
   * circle without computing `size / 2` by hand. Pass a smaller value
   * (e.g. for an iOS-style squircle) to square off the corners instead. */
  borderRadius?: number;
  /** Theme-derived gradient fill instead of flat `bg-muted`, when there's
   * no photo — for a "person identity" avatar (iOS Contacts style). Every
   * other call site keeps today's flat look unless it opts in.
   * @default "default" */
  variant?: "default" | "people";
  /** Renders through the app's own `Glass` material instead of a plain
   * surface — same convention as `HapticPressable`'s own `glass` prop; see
   * panelui-avatar.tsx's own doc comment for how it composes with
   * `variant="people"`. @default false */
  glass?: boolean;
}

/** Initials avatar on a muted circle (docs/design.md), swapping to `photoUrl`
 * once it's confirmed loadable. Resolves its own fallback text from
 * `given`/`family` — callers never compute initials themselves. */
export function Avatar({
  given,
  family,
  size = "md",
  className,
  photoUrl,
  borderRadius = 999,
  variant = "default",
  glass = false,
}: AvatarProps) {
  const a = given?.trim()?.[0] ?? "";
  const b = family?.trim()?.[0] ?? "";
  const fallback = (a + b).toUpperCase() || "?";
  // Resolves a server-relative photo_url (`/v1/files/:id/content`) against
  // the active backend and attaches auth on native. Memoized inside the
  // hook: a new `{ uri }` object every render reads to expo-image as a new
  // source on native, canceling and restarting the fetch — a caller
  // re-rendering faster than the image can load (e.g. a toast pushing
  // progress updates) would never see it finish.
  const source = useFileSource(photoUrl);

  return (
    <PanelAvatar
      source={source}
      fallback={fallback}
      className={className}
      size={size}
      variant={variant}
      glass={glass}
      style={{ borderRadius, borderCurve: "continuous" }}
      imageProps={{ style: { borderRadius }, contentFit: "cover" }}
    />
  );
}
