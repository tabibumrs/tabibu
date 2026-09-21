/**
 * Pure arithmetic for the avatar stack (overlap offset, overflow count),
 * split out because each is easy to get subtly wrong — a `max` of zero
 * hiding everyone, a `total` below the visible count, a negative overlap.
 */

/** Rendered diameter of each avatar size, in points. */
export const AVATAR_SIZE_POINTS = { sm: 32, md: 40, lg: 56, xl: 80 } as const;

export type AvatarSizeName = keyof typeof AVATAR_SIZE_POINTS;

/**
 * How much of each avatar the next one covers, as a share of its diameter.
 * A third is enough for the faces to read as one group and to still leave the
 * widest part of every face visible.
 */
export const AVATAR_GROUP_OVERLAP_RATIO = 0.32;

/**
 * Points one avatar slides under its neighbour. Derived from size (not
 * fixed) so proportions hold across the size ladder; a caller's override is
 * clamped to [0, diameter] so it can close the stack but never open a gap.
 */
export function avatarGroupOverlap(
  size: AvatarSizeName,
  overlap?: number
): number {
  const diameter = AVATAR_SIZE_POINTS[size] ?? AVATAR_SIZE_POINTS.md;
  if (overlap === undefined || !Number.isFinite(overlap)) {
    return Math.round(diameter * AVATAR_GROUP_OVERLAP_RATIO);
  }
  return Math.min(Math.max(overlap, 0), diameter);
}

export interface AvatarGroupCount {
  /** How many avatars to render. */
  visible: number;
  /** How many are left over, for the trailing count. `0` renders no count. */
  overflow: number;
}

/**
 * Splits faces into shown vs. hidden. `max` counts faces, not slots — a
 * cap of three with five people shows three avatars and a `+2`.
 */
export function avatarGroupCount(
  count: number,
  max?: number,
  total?: number
): AvatarGroupCount {
  const people = Number.isFinite(count) ? Math.max(Math.trunc(count), 0) : 0;

  // An unusable cap is no cap: a `max` of zero or NaN reads as "not set", never
  // as "hide everyone", because an empty row is never what a caller meant.
  const capped =
    max !== undefined && Number.isFinite(max) && max >= 1
      ? Math.min(Math.trunc(max), people)
      : people;

  // `total` describes a population the children only sample, so it can only add
  // to the count — a total below what is already on screen is stale, not a
  // reason to claim there are fewer people than the row is showing.
  const population =
    total !== undefined && Number.isFinite(total)
      ? Math.max(Math.trunc(total), people)
      : people;

  return { visible: capped, overflow: Math.max(population - capped, 0) };
}
