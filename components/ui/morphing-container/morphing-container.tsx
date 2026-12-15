/**
 * MorphingContainer — shows one of several `Item`s, morphing its own box
 * size to whichever is active instead of jumping.
 *
 * ```tsx
 * <MorphingContainer value={activeKey} animation="fade-in">
 *   <MorphingContainer.Item value="a"><ComponentA /></MorphingContainer.Item>
 *   <MorphingContainer.Item value="b"><ComponentB /></MorphingContainer.Item>
 * </MorphingContainer>
 * ```
 *
 * Every `Item` mounts once at the container's mount and never unmounts —
 * required, not an optimization: `expo-glass-effect`'s `GlassView` only gets
 * one real chance ever to apply its native material (an `isMounted` gate
 * means only the first post-attach `layoutSubviews()` can succeed), so a
 * remounted `Glass` child is poisoned for its whole lifetime. "Switching" is
 * done by animating opacity/position only.
 *
 * Each `Item` renders in an unconstrained absolute box and reports its own
 * size via `onLayout`; the container tracks the *active* item's real size,
 * not the widest of them.
 *
 * An inactive `Item` is hidden by translating past the root's `overflow:
 * hidden` clip, never by resting at `opacity: 0` — a Glass child under a
 * sustained zero-opacity ancestor never recovers its material (see
 * `glass.tsx`). `opacity` is touched only as a transient pass-through
 * during an active transition.
 */
import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { type LayoutChangeEvent } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { cn } from "@/lib/cn";
import {
  duration as durationPresets,
  easing as easingPresets,
} from "@/components/ui/animate";

export type MorphingContainerAnimation =
  | "fade-in"
  | "slide-in-left"
  | "slide-in-right"
  | "rotate";

/** How far a "rotate" transition travels, in points — text-animation.tsx's
 * own `ROTATE_DISTANCE`, reused directly rather than re-tuned. */
const ROTATE_DISTANCE = 22;

/**
 * How far an inactive item translates once hidden — far past any real
 * layout, so it never needs sizing against actual content. A position, not
 * `opacity: 0` — see the file-level note on why Glass never recovers from
 * resting at zero opacity.
 */
const HIDE_OFFSET = 10_000;

interface ItemSize {
  width: number;
  height: number;
}

export interface MorphingContainerItemProps {
  /** Which key this item answers to — matched against the root's `value`. */
  value: string;
  /**
   * Unmount this item's children once it has finished hiding, and mount them
   * again when it becomes active. An opt-out of the never-unmount rule above,
   * for items with no Glass inside — e.g. RequireData's loader, which would
   * otherwise keep its spinner animating off-screen forever after the data
   * arrives. Never set it on an item containing Glass.
   */
  unmountWhenHidden?: boolean;
  children?: ReactNode;
}

/**
 * A declaration, not a rendered component — `MorphingContainer` reads
 * `value`/`children` straight off the element and draws it itself, the
 * same "marker child" shape `Menu.Background`/`Popover`'s own parts use.
 */
function MorphingContainerItem(_props: MorphingContainerItemProps): null {
  return null;
}
MorphingContainerItem.displayName = "MorphingContainer.Item";

function isItemElement(
  child: ReactNode,
): child is ReactElement<MorphingContainerItemProps> {
  return isValidElement(child) && child.type === MorphingContainerItem;
}

export interface MorphingContainerProps {
  /** Which `Item` reads as active. Controlled only — this component has no
   * selection behavior of its own, only a caller-driven display switch. */
  value: string;
  /** How the outgoing/incoming pair transition. Defaults to `"fade-in"`. */
  animation?: MorphingContainerAnimation;
  /** Overrides the default timing for the chosen `animation`, in ms. */
  duration?: number;
  /**
   * Take the parent's full width and stretch every item across it, sizing
   * the height from the active item laid out in normal flow (no animated
   * size). For step-style content (a form, a list) — and anything inside a
   * sheet with an `auto` detent, which needs real content height to measure
   * — rather than the default shrink-wrapped swap, where the container
   * resizes in both directions to each item's natural size.
   * @default false
   */
  fill?: boolean;
  className?: string;
  children?: ReactNode;
}

function MorphingContainerRoot({
  value,
  animation = "fade-in",
  duration: durationMs,
  fill = false,
  className,
  children,
}: MorphingContainerProps) {
  const reducedMotion = useReducedMotion();

  const items = useMemo(
    () => Children.toArray(children).filter(isItemElement),
    [children],
  );
  // The active item paints last (on top) regardless of declared order, so
  // an incoming slide/rotate reads as arriving *over* the outgoing one.
  const ordered = useMemo(
    () =>
      [...items].sort(
        (a, b) =>
          Number(a.props.value === value) - Number(b.props.value === value),
      ),
    [items, value],
  );

  const [sizes, setSizes] = useState<Record<string, ItemSize>>({});
  const activeSize = sizes[value];

  const width = useSharedValue(0);
  const height = useSharedValue(0);
  // Only the *first* time a given key's size resolves does it jump instead
  // of animating — a key measured once keeps its animated transition on
  // every later return to it.
  const everSized = useRef<Set<string>>(new Set());

  const handleLayout = useCallback(
    (key: string) => (e: LayoutChangeEvent) => {
      const { width: w, height: h } = e.nativeEvent.layout;
      setSizes((prev) => {
        const existing = prev[key];
        if (existing && existing.width === w && existing.height === h) {
          return prev;
        }
        return { ...prev, [key]: { width: w, height: h } };
      });
    },
    [],
  );

  useEffect(() => {
    if (!activeSize) return;
    const firstTimeForKey = !everSized.current.has(value);
    everSized.current.add(value);

    if (reducedMotion || firstTimeForKey) {
      width.value = activeSize.width;
      height.value = activeSize.height;
      return;
    }
    width.value = withTiming(activeSize.width, {
      duration: durationMs ?? durationPresets.ui,
      easing: easingPresets.easeInOut,
    });
    height.value = withTiming(activeSize.height, {
      duration: durationMs ?? durationPresets.ui,
      easing: easingPresets.easeInOut,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, activeSize?.width, activeSize?.height, reducedMotion]);

  // `fill` sizes from the active item in normal flow (see the item view),
  // so nothing about the container itself animates.
  const containerStyle = useAnimatedStyle(() =>
    fill ? {} : { width: width.value, height: height.value },
  );

  return (
    <Animated.View
      className={cn(
        "relative overflow-hidden py-4",
        fill && "w-full",
        className,
      )}
      style={containerStyle}
    >
      {ordered.map((item) => (
        <MorphingContainerItemView
          key={item.props.value}
          active={item.props.value === value}
          animation={animation}
          duration={durationMs}
          reducedMotion={reducedMotion}
          itemWidth={sizes[item.props.value]?.width}
          unmountWhenHidden={item.props.unmountWhenHidden}
          fill={fill}
          onLayout={handleLayout(item.props.value)}
        >
          {item.props.children}
        </MorphingContainerItemView>
      ))}
    </Animated.View>
  );
}
MorphingContainerRoot.displayName = "MorphingContainer";

function MorphingContainerItemView({
  active,
  animation,
  duration: durationMs,
  reducedMotion,
  itemWidth,
  unmountWhenHidden = false,
  fill = false,
  onLayout,
  children,
}: {
  active: boolean;
  unmountWhenHidden?: boolean;
  fill?: boolean;
  animation: MorphingContainerAnimation;
  duration?: number;
  reducedMotion: boolean;
  itemWidth: number | undefined;
  onLayout: (e: LayoutChangeEvent) => void;
  children?: ReactNode;
}) {
  // Never rests at 0 (see file-level note) — only a transient pass-through
  // while animating toward/from 1; `hidden` owns at-rest hiding.
  const opacity = useSharedValue(1);
  // translateX for slide-in-*, translateY for rotate — unused (0) for fade-in.
  const travel = useSharedValue(0);
  // 0 = on-screen, 1 = translated past the root's own `overflow: hidden`
  // clip. The at-rest hidden state for an inactive item — genuinely
  // invisible without ever setting opacity to 0 and leaving it there.
  const hidden = useSharedValue(active ? 0 : 1);

  // Read at animation-time, not as an effect dependency — a resize while
  // this item is sitting still (inactive, or already at rest) must not
  // replay its transition; only `active` actually changing should.
  const itemWidthRef = useRef(itemWidth);
  itemWidthRef.current = itemWidth;

  const mounted = useRef(false);

  // unmountWhenHidden only: whether children are in the tree. Set during
  // render on activation (so they exist to animate in); cleared once a hide
  // has finished — from the worklet below, via `release`.
  const [rendered, setRendered] = useState(active);
  if (active && !rendered) setRendered(true);
  const release = useCallback(() => {
    if (unmountWhenHidden) setRendered(false);
  }, [unmountWhenHidden]);

  useEffect(() => {
    if (!mounted.current) {
      // The container's own first paint: snap straight to rest, no
      // entrance animation for whichever item starts active. Every item —
      // active or not — settles at full opacity; only `hidden` differs.
      mounted.current = true;
      opacity.value = 1;
      travel.value = 0;
      hidden.value = active ? 0 : 1;
      return;
    }

    if (reducedMotion) {
      opacity.value = 1;
      travel.value = 0;
      hidden.value = active ? 0 : 1;
      if (!active) release();
      return;
    }

    if (animation === "fade-in") {
      if (active) {
        hidden.value = 0;
        opacity.value = 0;
        opacity.value = withTiming(1, {
          duration: durationMs ?? durationPresets.normal,
          easing: easingPresets.easeOut,
        });
      } else {
        opacity.value = withTiming(
          0,
          {
            duration: durationMs ?? durationPresets.normal,
            easing: easingPresets.easeIn,
          },
          (finished) => {
            "worklet";
            if (finished) {
              hidden.value = 1;
              opacity.value = 1;
              runOnJS(release)();
            }
          },
        );
      }
      travel.value = 0;
      return;
    }

    if (animation === "slide-in-left" || animation === "slide-in-right") {
      // Both the incoming and outgoing item travel the same declared
      // direction — a push, not a mirrored crossover.
      const sign = animation === "slide-in-left" ? -1 : 1;
      const distance = itemWidthRef.current ?? 0;
      if (active) {
        hidden.value = 0;
        travel.value = -sign * distance;
        travel.value = withTiming(0, {
          duration: durationMs ?? durationPresets.normal,
          easing: easingPresets.easeOut,
        });
        opacity.value = 0;
        opacity.value = withTiming(1, {
          duration: durationMs ?? durationPresets.normal,
        });
      } else {
        travel.value = withTiming(sign * distance, {
          duration: durationMs ?? durationPresets.normal,
          easing: easingPresets.easeIn,
        });
        opacity.value = withTiming(
          0,
          { duration: durationMs ?? durationPresets.normal },
          (finished) => {
            "worklet";
            if (finished) {
              hidden.value = 1;
              travel.value = 0;
              opacity.value = 1;
              runOnJS(release)();
            }
          },
        );
      }
      return;
    }

    // rotate — the same vertical dial TextAnimation.Rotating's own
    // RotatingPhrase uses, numbers included.
    if (active) {
      hidden.value = 0;
      travel.value = ROTATE_DISTANCE;
      travel.value = withTiming(0, {
        duration: durationMs ?? 300,
        easing: Easing.out(Easing.cubic),
      });
      opacity.value = 0;
      opacity.value = withTiming(1, { duration: 240 });
    } else {
      travel.value = withTiming(
        -ROTATE_DISTANCE,
        {
          duration: durationMs ?? 300,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          "worklet";
          if (finished) {
            hidden.value = 1;
            travel.value = 0;
            opacity.value = 1;
            runOnJS(release)();
          }
        },
      );
      opacity.value = withTiming(0, { duration: 200 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, animation, durationMs, reducedMotion]);

  const style = useAnimatedStyle(() => {
    const hideOffset = hidden.value * HIDE_OFFSET;
    return {
      opacity: opacity.value,
      transform:
        animation === "rotate"
          ? [{ translateY: travel.value + hideOffset }]
          : [{ translateX: travel.value }, { translateY: hideOffset }],
    };
  });

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        // `fill`: the active item sits in normal flow, so the container
        // (and anything measuring it — a sheet's `auto` detent) gets real
        // height from its content; only items on their way out overlay it.
        fill
          ? active
            ? { position: "relative" }
            : { position: "absolute", top: 0, left: 0, right: 0 }
          : { position: "absolute", top: 0, left: 0 },
        style,
      ]}
      pointerEvents={active ? "auto" : "none"}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
    >
      {!unmountWhenHidden || rendered ? children : null}
    </Animated.View>
  );
}

export const MorphingContainer = Object.assign(MorphingContainerRoot, {
  Item: MorphingContainerItem,
});
