import { Avatar as PanelAvatar, AvatarSizeName } from "./panelui-avatar";

export interface AvatarProps {
  given?: string;
  family?: string;
  /** @default 40 */
  dimensions?: number;
  size?: AvatarSizeName;
  className?: string;
  /** Attempts to load this as the avatar image, falling back to initials
   * on a missing URL or a load error. */
  photoUrl?: string;
  /** @default 999 — past half of `size`, which always reads as a full
   * circle without computing `size / 2` by hand. Pass a smaller value
   * (e.g. for an iOS-style squircle) to square off the corners instead. */
  borderRadius?: number;
}

/** Initials avatar on a muted circle (design.md §7), swapping to `photoUrl`
 * once it's confirmed loadable. Resolves its own fallback text from
 * `given`/`family` — callers never compute initials themselves. */
export function Avatar({
  given,
  family,
  size = "md",
  dimensions = 40,
  className,
  photoUrl,
  borderRadius = 999,
}: AvatarProps) {
  const a = given?.trim()?.[0] ?? "";
  const b = family?.trim()?.[0] ?? "";
  const fallback = (a + b).toUpperCase() || "?";

  return (
    <PanelAvatar
      source={photoUrl ? { uri: photoUrl } : undefined}
      fallback={fallback}
      className={className}
      size={size}
      style={{
        width: dimensions,
        height: dimensions,
        borderRadius,
        borderCurve: "continuous",
      }}
      imageProps={{ style: { borderRadius }, contentFit: "cover" }}
    />
  );
}
