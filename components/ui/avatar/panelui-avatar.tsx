import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  StyleSheet,
  View,
  type ViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Image, type ImageProps } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { tv, type VariantProps } from "tailwind-variants";
import { Text, textChildren } from "@/components/ui/text";
import { Glass } from "@/components/ui/glass";
import { cn } from "@/lib/cn";
import { useAvatarGradientColors } from "./avatar-gradient";
import {
  AVATAR_SIZE_POINTS,
  avatarGroupCount,
  avatarGroupOverlap,
  type AvatarSizeName,
} from "./avatar-group";
import { avatarSourceIdentity } from "./avatar-source";

/** A named bucket (from AVATAR_SIZE_POINTS) or an explicit pixel diameter —
 * folds what used to be two separate props (`size` + `dimensions`) into
 * one. Named sizes drive `avatarVariants`' own Tailwind classes (root
 * border/rounding, fallback text size); a numeric size sets
 * width/height/fallback font size directly, bypassing that lookup. */
export type AvatarSize = AvatarSizeName | number;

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
  extends
    Omit<ViewProps, "style">,
    Omit<VariantProps<typeof avatarVariants>, "size"> {
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** Image source; falls back to initials when missing or on load error. */
  source?: ImageProps["source"];
  /** Fallback text, e.g. initials ("KA"). */
  fallback?: string;
  imageProps?: Omit<ImageProps, "source">;
  /** @default "md" */
  size?: AvatarSize;
  /**
   * Tabibu addition: extra classes for the inner image slot. `className`
   * alone only reaches the outer clipping container, so a non-circular
   * shape (e.g. a squircle) needs the image rounded to match, or its
   * square corner shows through.
   */
  imageClassName?: string;
  /** Theme-derived gradient fill instead of flat `bg-muted`, when there's
   * no image to show — gated behind this variant so no other avatar's look
   * changes; every call site opts in manually. @default "default" */
  variant?: "default" | "people";
  /** Renders through the app's own `Glass` material instead of a plain
   * `View` — same convention as `HapticPressable`'s own `glass` prop. When
   * `variant="people"` too, the material is tinted with the gradient's own
   * representative tone (`Glass` only supports one tint color, not a
   * multi-stop fill). @default false */
  glass?: boolean;
}

/** Renders `face` inside whichever surface `glass`/`showGradient` call for
 * — a plain `View` (the original, default look), a theme gradient
 * (`variant="people"`, no photo, not glass), or the app's own `Glass`
 * material (`glass`, tinted by the gradient when `variant="people"` too).
 * `ref` only forwards on the plain-View path — `Glass` isn't a forwardRef
 * component and no existing call site needs a ref into the glass/gradient
 * paths. */
const AvatarSurface = forwardRef<
  View,
  {
    glass: boolean;
    showGradient: boolean;
    rootClassName: string;
    style?: StyleProp<ViewStyle>;
    face: ReactNode;
    viewProps: Record<string, unknown>;
    /** The avatar's actual rendered diameter — Glass's `radius` prop needs a
     * real point value (it shapes the native material's own corners
     * directly, independent of `className`'s "rounded-full"; see Glass's own
     * doc comment: an un-rounded material clipped to a rounded parent loses
     * its lit edge). Half of this makes the material a perfect circle. */
    pixelSize: number;
  }
>(
  (
    { glass, showGradient, rootClassName, style, face, viewProps, pixelSize },
    ref,
  ) => {
    const gradientColors = useAvatarGradientColors();

    if (glass) {
      // The material is a layer *behind* the face, not its container: Text
      // hosted inside the native GlassView gets its glyphs clipped on iOS
      // (the initials showed only their bottom half), while a sibling
      // drawn over the glass renders normally.
      return (
        <View
          className={cn(rootClassName, "overflow-visible bg-transparent border-0")}
          style={style}
          {...viewProps}
        >
          <Glass
            interactive
            radius={pixelSize / 2}
            fallbackClassName="bg-card border border-border"
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            className="items-center justify-center"
          >
            {face}
          </View>
        </View>
      );
    }
    if (showGradient) {
      return (
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[{ borderRadius: 999, overflow: "hidden" }, style]}
          {...viewProps}
        >
          <View className="flex-1 items-center justify-center">{face}</View>
        </LinearGradient>
      );
    }
    return (
      <View
        ref={ref}
        accessibilityRole="image"
        className={rootClassName}
        style={style}
        {...viewProps}
      >
        {face}
      </View>
    );
  },
);
AvatarSurface.displayName = "AvatarSurface";

const AvatarRoot = forwardRef<View, AvatarProps>(
  (
    {
      className,
      size = "md",
      source,
      fallback,
      imageProps,
      imageClassName,
      variant = "default",
      glass = false,
      children,
      style,
      ...props
    },
    ref,
  ) => {
    const [failedSource, setFailedSource] = useState<string>();
    const namedSize = typeof size === "number" ? undefined : size;
    const {
      root,
      image,
      fallback: fallbackSlot,
    } = avatarVariants({
      size: namedSize,
    });
    const sourceIdentity = avatarSourceIdentity(source);
    const showImage = !!source && failedSource !== sourceIdentity;
    const pixelSize =
      typeof size === "number" ? size : AVATAR_SIZE_POINTS[size];
    const showGradient = variant === "people" && !showImage;
    const { style: imagePropsStyle, ...restImageProps } = imageProps ?? {};

    // lineHeight travels with fontSize: the size slot's own `text-*` class
    // also sets a (small) line height, and a 48pt glyph in a 20pt line box
    // gets its top cut off — visibly so inside Glass on iOS.
    const fallbackStyle =
      typeof size === "number"
        ? {
            fontSize: Math.round(size * 0.4),
            lineHeight: Math.round(size * 0.4 * 1.2),
          }
        : undefined;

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
      <Text
        className={fallbackSlot({
          className: showGradient ? "text-white" : undefined,
        })}
        style={fallbackStyle}
      >
        {fallback ?? "?"}
      </Text>
    );

    const rootStyle: StyleProp<ViewStyle> =
      typeof size === "number" ? [{ width: size, height: size }, style] : style;

    // The plain avatar is a single clipped node.
    if (!children) {
      return (
        <AvatarSurface
          ref={ref}
          glass={glass}
          showGradient={showGradient}
          rootClassName={root({ className })}
          style={rootStyle}
          face={face}
          viewProps={props}
          pixelSize={pixelSize}
        />
      );
    }

    // With an overlay it needs two: the face keeps overflow-hidden to round
    // the image, which would otherwise cut a corner badge in half, so the
    // overlay hangs off an unclipped wrapper around it.
    return (
      <View ref={ref} className={cn("self-start", className)} {...props}>
        <AvatarSurface
          glass={glass}
          showGradient={showGradient}
          rootClassName={root()}
          style={
            typeof size === "number" ? { width: size, height: size } : undefined
          }
          face={face}
          viewProps={{}}
          pixelSize={pixelSize}
        />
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
