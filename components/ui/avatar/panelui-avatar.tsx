import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { View, type ViewProps } from "react-native";
import { Image, type ImageProps } from "expo-image";
import { tv, type VariantProps } from "tailwind-variants";
import { Text, textChildren } from "@/components/ui/text";
import { cn } from "@/lib/cn";
import {
  AVATAR_SIZE_POINTS,
  avatarGroupCount,
  avatarGroupOverlap,
  type AvatarSizeName,
} from "./avatar-group";
import { avatarSourceIdentity } from "./avatar-source";

const avatarVariants = tv({
  slots: {
    root: "items-center justify-center overflow-hidden rounded-full border border-border bg-muted",
    image: "absolute rounded-full",
    fallback: "font-medium text-muted-foreground",
  },
  variants: {
    size: {
      sm: { root: "h-8 w-8", fallback: "text-xs" },
      md: { root: "h-10 w-10", fallback: "text-sm" },
      lg: { root: "h-14 w-14", fallback: "text-lg" },
      xl: { root: "h-20 w-20", fallback: "text-2xl" },
    },
  },
  defaultVariants: {
    size: "md",
  },
});

export interface AvatarProps
  extends ViewProps, VariantProps<typeof avatarVariants> {
  className?: string;
  /** Image source; falls back to initials when missing or on load error. */
  source?: ImageProps["source"];
  /** Fallback text, e.g. initials ("KA"). */
  fallback?: string;
  imageProps?: Omit<ImageProps, "source">;
  /** Explicit pixel diameter for the inner image, overriding
   * AVATAR_SIZE_POINTS[size] — needed since the image is sized by this
   * value directly, not by measuring its container (see the `image` slot's
   * own comment). Only required when a caller also overrides the root's
   * size via `style` (e.g. avatar.tsx's `dimensions` prop) to something
   * other than AVATAR_SIZE_POINTS[size]. */
  dimensions?: number;
  /**
   * Tabibu addition: extra classes for the inner image slot. `className`
   * alone only reaches the outer clipping container, so a non-circular
   * shape (e.g. a squircle) needs the image rounded to match, or its
   * square corner shows through.
   */
  imageClassName?: string;
}

const AvatarRoot = forwardRef<View, AvatarProps>(
  (
    {
      className,
      size,
      source,
      fallback,
      imageProps,
      imageClassName,
      dimensions,
      children,
      ...props
    },
    ref,
  ) => {
    const [failedSource, setFailedSource] = useState<string>();
    const { root, image, fallback: fallbackSlot } = avatarVariants({ size });
    const sourceIdentity = avatarSourceIdentity(source);
    const showImage = !!source && failedSource !== sourceIdentity;
    const pixelSize = dimensions ?? AVATAR_SIZE_POINTS[size ?? "md"];
    const { style: imagePropsStyle, ...restImageProps } = imageProps ?? {};
    const face = showImage ? (
      <Image
        className={image({ className: imageClassName })}
        {...restImageProps}
        source={source}
        style={[{ width: pixelSize, height: pixelSize }, imagePropsStyle]}
        onError={(event) => {
          setFailedSource(sourceIdentity);
          imageProps?.onError?.(event);
        }}
      />
    ) : (
      <Text className={fallbackSlot()}>{fallback ?? "?"}</Text>
    );

    // The plain avatar is a single clipped node.
    if (!children) {
      return (
        <View
          ref={ref}
          accessibilityRole="image"
          className={root({ className })}
          {...props}
        >
          {face}
        </View>
      );
    }

    // With an overlay it needs two: the face keeps overflow-hidden to round
    // the image, which would otherwise cut a corner badge in half, so the
    // overlay hangs off an unclipped wrapper around it.
    return (
      <View ref={ref} className={cn("self-start", className)} {...props}>
        <View accessibilityRole="image" className={root()}>
          {face}
        </View>
        {textChildren(children)}
      </View>
    );
  },
);
AvatarRoot.displayName = "Avatar";

export interface AvatarBadgeProps extends ViewProps {
  className?: string;
  children?: ReactNode;
}

/**
 * Overlay pinned to the avatar's top-right — an unread count, a presence dot.
 *
 * The ring is `border-background` so the badge separates from the image
 * whatever surface the avatar sits on.
 */
const AvatarBadge = forwardRef<View, AvatarBadgeProps>(
  ({ className, children, ...props }, ref) => (
    <View
      ref={ref}
      className={cn(
        "absolute -inset-e-1 -top-1 rounded-full border-2 border-background",
        className,
      )}
      {...props}
    >
      {textChildren(children)}
    </View>
  ),
);
AvatarBadge.displayName = "Avatar.Badge";

export interface AvatarGroupProps extends ViewProps {
  className?: string;
  /** Size for every avatar in the stack. A child's own `size` still wins. */
  size?: AvatarSizeName;
  /** How many faces to show before the rest collapse into a trailing `+N`. */
  max?: number;
  /** Total people, when children are only a sample — overflow counts against this, not `children.length`. */
  total?: number;
  /** Points each avatar slides under the one before it. Defaults to a third of the size. */
  overlap?: number;
}

/**
 * A row of overlapping avatars with an overflow `+N` at the end. Children
 * stay in logical (assistive-traversal) order; z-index alone stacks the
 * first face on top.
 *
 * ```tsx
 * <Avatar.Group max={3} total={members.length}>
 *   {members.map((m) => <Avatar key={m.id} source={{ uri: m.avatarUrl }} fallback={m.initials} />)}
 * </Avatar.Group>
 * ```
 */
const AvatarGroup = forwardRef<View, AvatarGroupProps>(
  (
    { className, size = "md", max, total, overlap, children, ...props },
    ref,
  ) => {
    const faces = Children.toArray(children).filter(
      isValidElement,
    ) as ReactElement<AvatarProps>[];
    const { visible, overflow } = avatarGroupCount(faces.length, max, total);
    const slide = avatarGroupOverlap(size, overlap);

    // Logical reading order: visible people first, then the overflow summary.
    // Painting order is independent and applied to each wrapper below.
    const stack: { key: string; node: ReactNode }[] = [];

    for (let index = 0; index < visible; index += 1) {
      const face = faces[index]!;
      stack.push({
        key: String(face.key ?? index),
        node: cloneElement(face, {
          size: face.props.size ?? size,
          className: cn("border-2 border-background", face.props.className),
        }),
      });
    }

    if (overflow > 0) {
      stack.push({
        key: "overflow",
        node: (
          <AvatarRoot
            size={size}
            fallback={`+${overflow}`}
            accessibilityLabel={`${overflow} more`}
            className="border-2 border-background"
          />
        ),
      });
    }

    return (
      <View
        ref={ref}
        className={cn("flex-row self-start", className)}
        {...props}
        accessibilityRole="list"
      >
        {stack.map((entry, index) => (
          <View
            key={entry.key}
            role="listitem"
            style={{
              zIndex: stack.length - index,
              marginStart: index === 0 ? 0 : -slide,
            }}
          >
            {entry.node}
          </View>
        ))}
      </View>
    );
  },
);
AvatarGroup.displayName = "Avatar.Group";

export const Avatar = Object.assign(AvatarRoot, {
  Badge: AvatarBadge,
  Group: AvatarGroup,
});

export {
  AVATAR_GROUP_OVERLAP_RATIO,
  AVATAR_SIZE_POINTS,
  avatarGroupCount,
  avatarGroupOverlap,
  type AvatarGroupCount,
  type AvatarSizeName,
} from "./avatar-group";
