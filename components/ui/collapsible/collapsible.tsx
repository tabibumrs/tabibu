/**
 * Collapsible — one section of content that a header shows and hides.
 *
 * ```tsx
 * <Collapsible variant="surface">
 *   <Collapsible.Trigger>
 *     Delivery options
 *     <Collapsible.Indicator />
 *   </Collapsible.Trigger>
 *   <Collapsible.Content>
 *     <Text>Anything, of any height.</Text>
 *   </Collapsible.Content>
 * </Collapsible>
 * ```
 *
 * Unlike `Accordion`, the body stays mounted and animates height instead of
 * unmounting, so state inside (scroll, form input, video progress) survives
 * being closed — use `Accordion` when sections are mutually exclusive or the
 * body is expensive and rarely opened. Height can't animate from `auto`, so
 * the body is measured (rendered) once even if never opened. Reduced motion
 * snaps between states instead of animating.
 */
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  Pressable,
  View,
  type PressableProps,
  type Text as RNText,
  type ViewProps,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { tv } from 'tailwind-variants';
import { ChevronDownIcon } from '@/components/ui/icons';
import { Collapse, COLLAPSE_DURATION } from '@/components/ui/collapse';
import { Text, type TextProps, textChildren } from '@/components/ui/text';

export type CollapsibleVariant = 'default' | 'surface' | 'ghost';


const collapsibleVariants = tv({
  slots: {
    root: 'w-full flex-col',
    trigger: 'flex-row items-center justify-between gap-4 py-4',
    title: 'flex-1 text-base font-medium text-foreground',
    indicator: 'items-center justify-center',
    content: 'pb-4',
    contentText: 'text-sm text-muted-foreground',
  },
  variants: {
    variant: {
      default: { trigger: 'px-1', content: 'px-1' },
      surface: {
        root: 'overflow-hidden rounded-2xl border border-border bg-surface',
        trigger: 'px-4',
        content: 'px-4',
      },
      ghost: { trigger: 'px-0', content: 'px-0' },
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

interface CollapsibleContextValue {
  open: boolean;
  toggle: () => void;
  isDisabled: boolean;
  variant: CollapsibleVariant;
  duration: number;
}

const CollapsibleContext = createContext<CollapsibleContextValue | null>(null);

function useCollapsible(component: string): CollapsibleContextValue {
  const context = useContext(CollapsibleContext);
  if (!context) throw new Error(`${component} must be used within a <Collapsible>`);
  return context;
}

export interface CollapsibleProps extends ViewProps {
  className?: string;
  variant?: CollapsibleVariant;
  /** Whether the body is showing, controlled. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Stops the trigger opening or closing it, and marks it disabled to a screen reader. */
  isDisabled?: boolean;
  /**
   * Open/close animation length in ms — the body's height and the chevron's
   * rotation both follow it, so they stay in step. Lower it for a
   * collapsible the user toggles constantly (e.g. DataRow), where the
   * default would be felt over and over. @default COLLAPSE_DURATION (200)
   */
  duration?: number;
  children?: ReactNode;
}

const CollapsibleRoot = forwardRef<View, CollapsibleProps>(
  (
    {
      className,
      variant = 'default',
      open,
      defaultOpen = false,
      onOpenChange,
      isDisabled = false,
      duration = COLLAPSE_DURATION,
      children,
      ...props
    },
    ref
  ) => {
    const [internal, setInternal] = useState(defaultOpen);
    const isControlled = open !== undefined;
    const isOpen = isControlled ? open : internal;

    const toggle = useCallback(() => {
      const next = !isOpen;
      if (!isControlled) setInternal(next);
      onOpenChange?.(next);
    }, [isOpen, isControlled, onOpenChange]);

    const context = useMemo(
      () => ({ open: isOpen, toggle, isDisabled, variant, duration }),
      [isOpen, toggle, isDisabled, variant, duration]
    );

    const { root } = collapsibleVariants({ variant });

    return (
      <CollapsibleContext.Provider value={context}>
        <View ref={ref} className={root({ className })} {...props}>
          {children}
        </View>
      </CollapsibleContext.Provider>
    );
  }
);
CollapsibleRoot.displayName = 'Collapsible';

export interface CollapsibleTriggerProps extends Omit<PressableProps, 'children'> {
  className?: string;
  children?: ReactNode;
}

/** The pressable header row. Bare strings are wrapped in the title style. */
const CollapsibleTrigger = forwardRef<View, CollapsibleTriggerProps>(
  ({ className, children, onPress, ...props }, ref) => {
    const { open, toggle, isDisabled, variant } = useCollapsible('Collapsible.Trigger');
    const { trigger, title } = collapsibleVariants({ variant });

    return (
      <Pressable
        ref={ref}
        {...props}
        accessibilityRole="button"
        accessibilityState={{ expanded: open, disabled: isDisabled }}
        disabled={isDisabled}
        className={trigger({ className })}
        onPress={(event) => {
          onPress?.(event);
          toggle();
        }}
      >
        {textChildren(children, (text) => (
          <Text className={title()}>{text}</Text>
        ))}
      </Pressable>
    );
  }
);
CollapsibleTrigger.displayName = 'Collapsible.Trigger';

const CollapsibleTitle = forwardRef<RNText, TextProps>(({ className, ...props }, ref) => {
  const { variant } = useCollapsible('Collapsible.Title');
  const { title } = collapsibleVariants({ variant });
  return <Text ref={ref} className={title({ className })} {...props} />;
});
CollapsibleTitle.displayName = 'Collapsible.Title';

export interface CollapsibleIndicatorProps extends ViewProps {
  className?: string;
  /** Replaces the default chevron. */
  children?: ReactNode;
}

/** Chevron that rotates 180° while the body is open. */
const CollapsibleIndicator = forwardRef<View, CollapsibleIndicatorProps>(
  ({ className, children, ...props }, ref) => {
    const { open, variant, duration } = useCollapsible('Collapsible.Indicator');
    const { indicator } = collapsibleVariants({ variant });
    const reducedMotion = useReducedMotion();
    const progress = useSharedValue(open ? 1 : 0);

    useEffect(() => {
      progress.value = reducedMotion
        ? open
          ? 1
          : 0
        : withTiming(open ? 1 : 0, { duration });
    }, [open, reducedMotion, progress, duration]);

    const style = useAnimatedStyle(() => ({
      transform: [{ rotate: `${progress.value * 180}deg` }],
    }));

    return (
      <Animated.View style={style}>
        <View ref={ref} className={indicator({ className })} {...props}>
          {children ?? <ChevronDownIcon size={18} />}
        </View>
      </Animated.View>
    );
  }
);
CollapsibleIndicator.displayName = 'Collapsible.Indicator';

export interface CollapsibleContentProps extends ViewProps {
  className?: string;
  /** See Collapse's own `unmountOnClose` — drops the body while closed. */
  unmountOnClose?: boolean;
  children?: ReactNode;
}

/**
 * The body, opened and closed by animating its own height (stays mounted
 * while closed — see file header). Hidden from the accessibility tree too
 * while closed, not just visually.
 */
const CollapsibleContent = forwardRef<View, CollapsibleContentProps>(
  ({ className, unmountOnClose, children, ...props }, ref) => {
    const { open, variant, duration } = useCollapsible('Collapsible.Content');
    const { content, contentText } = collapsibleVariants({ variant });

    return (
      <Collapse
        open={open}
        duration={duration}
        unmountOnClose={unmountOnClose}
        className={content({ className })}
      >
        <View
          ref={ref}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          {...props}
        >
          {textChildren(children, (text) => (
            <Text className={contentText()}>{text}</Text>
          ))}
        </View>
      </Collapse>
    );
  }
);
CollapsibleContent.displayName = 'Collapsible.Content';

export const Collapsible = Object.assign(CollapsibleRoot, {
  Trigger: CollapsibleTrigger,
  Title: CollapsibleTitle,
  Indicator: CollapsibleIndicator,
  Content: CollapsibleContent,
});
