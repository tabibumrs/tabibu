/**
 * Collapse — a body that opens and closes by animating its own height.
 *
 * Height can't animate from `auto`, so content is measured first and taken
 * out of flow while animating — otherwise a nested Collapse or still-
 * streaming content would measure an unsettled height and clip to it. Once
 * animation finishes, both are dropped so layout keeps tracking growing
 * content.
 *
 * ```tsx
 * <Collapse open={open}>
 *   <Text>Anything, of any height.</Text>
 * </Collapse>
 * ```
 *
 * `Accordion` unmounts instead (cheaper when closed state costs nothing);
 * use this when the body opens/closes often and remounting would lose
 * scroll position or restart animations.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type ViewProps } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { cn } from '@/lib/cn';

/** Long enough to read as the panel opening, short enough not to be waited on. */
export const COLLAPSE_DURATION = 200;

export interface CollapseProps extends Omit<ViewProps, 'children'> {
  open: boolean;
  /** Classes on the measured content, not on the clipping frame. */
  className?: string;
  duration?: number;
  /**
   * Unmount the body once it has finished closing, and mount it again on
   * open — instead of keeping it rendered (and measured) while closed. Loses
   * any state inside, so only for stateless bodies; worth it in long lists
   * (DataRow), where every closed row otherwise keeps its whole body alive.
   */
  unmountOnClose?: boolean;
  children?: ReactNode;
}

export function Collapse({
  open,
  className,
  duration = COLLAPSE_DURATION,
  unmountOnClose = false,
  children,
  ...props
}: CollapseProps) {
  const reducedMotion = useReducedMotion();
  const [height, setHeight] = useState(0);
  const [animating, setAnimating] = useState(false);
  const progress = useSharedValue(open ? 1 : 0);
  const mounted = useRef(false);
  // Whether the body is in the tree (unmountOnClose only). Set during render
  // on open, so the content exists on the same commit to be measured; only
  // cleared once a close has finished animating.
  const [rendered, setRendered] = useState(open);
  if (open && !rendered) setRendered(true);

  useEffect(() => {
    // The first pass is not a transition — a body that starts open should be
    // open, not play its own entrance at nobody.
    if (!mounted.current) {
      mounted.current = true;
      progress.value = open ? 1 : 0;
      return;
    }
    if (reducedMotion) {
      progress.value = open ? 1 : 0;
      setAnimating(false);
      if (!open) setRendered(false);
      return;
    }
    setAnimating(true);
    progress.value = withTiming(open ? 1 : 0, { duration }, (finished) => {
      if (!finished) return;
      runOnJS(setAnimating)(false);
      if (!open) runOnJS(setRendered)(false);
    });
  }, [open, reducedMotion, duration, progress]);

  const style = useAnimatedStyle(() => ({
    height: progress.value * height,
    opacity: progress.value,
  }));

  // Re-measured rather than measured once: a body whose content is still
  // streaming in grows, and a height captured on the first frame would crop it.
  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    setHeight((current) => (Math.abs(current - next) < 1 ? current : next));
  };

  // Dropped once open and settled so layout is natural again; keeping them
  // would clip nested/streaming content to an unsettled height.
  const natural = open && !animating;

  return (
    <Animated.View
      style={natural ? undefined : style}
      className={natural ? undefined : 'overflow-hidden'}
    >
      {/* Same two elements in both modes — a style change, not a remount,
          which would lose state inside. */}
      <View
        onLayout={onLayout}
        style={natural ? undefined : { position: 'absolute', left: 0, right: 0, top: 0 }}
        className={cn(className)}
        {...props}
      >
        {!unmountOnClose || rendered ? children : null}
      </View>
    </Animated.View>
  );
}
Collapse.displayName = 'Collapse';
