/**
 * Fab — the floating action button. One per screen; for several, use a
 * `ButtonGroup` in a bar, or this with `Fab.Group` if one really leads.
 *
 * ```tsx
 * <Fab icon={<PlusIcon size={24} />} accessibilityLabel="New note" onPress={compose} />
 * ```
 *
 * Positions absolutely against its nearest positioned ancestor (the screen).
 * Give scrolling content enough bottom padding to clear it — this can't know
 * list height, and a Fab parked on the last row is the common failure.
 *
 * `Fab.Group` opens a `dial` (column of labeled round actions), a `menu`
 * (one panel of rows, platform-menu-shaped), or `native` (real SwiftUI/
 * Compose menu, falling back to `menu` where unavailable). `Fab.Group` must
 * be written in the screen's root container — it draws its close-catcher and
 * buttons as absolutely-positioned siblings measured from that parent, and
 * staying in the screen's own tree (not a portal) means pushing a new screen
 * over it hides the dial along with everything else.
 *
 * Every surface (trigger, dial actions, menu panel) always draws in the
 * iOS 26 floating-control glass material — no opt-in flag, no tinted fill;
 * variant colour goes on the glyph instead (red on `destructive`). Falls
 * back to `FAB_FALLBACK_CLASS`'s neutral card + tinted ring on older iOS,
 * Android, web, or Reduce Transparency. Opening is modal via an invisible
 * full-screen `Pressable` behind the dial — never a visible scrim, per
 * direct request.
 */
import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type ViewProps,
} from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { tv, type VariantProps } from "tailwind-variants";
import { useCSSVariable } from "uniwind";
import { IconColorProvider, PlusIcon } from "@/components/ui/icons";
import { useBackHandler } from "@/hooks/use-back-handler";
import {
  NativeHost,
  getComposeMenu,
  getSwiftUIMenu,
  getSwiftUIModifiers,
} from "@/lib/native";
import {
  AnimatedPressable,
  type AnimatedPressableProps,
} from "@/components/ui/animated-pressable";
import { Glass, GlassContainer, useGlassMaterial } from "@/components/ui/glass";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/cn";
import { selectionTick } from "@/lib/haptics";

/** Which corner the button sits in. */
export type FabPlacement = "bottom-right" | "bottom-center" | "bottom-left";

/** How far from the edges a floating button sits, in points. */
const DEFAULT_OFFSET = 16;

// Slightly underdamped so actions read as arriving rather than placed; the
// stagger between them comes from where each one reads this spring, not a delay.
const OPEN_SPRING = { damping: 15, stiffness: 170, mass: 0.9 } as const;

/** How far behind the action above starts, as a share of the dial's opening. */
const STAGGER = 0.08;

/** How far an action starts below its resting place, in points. */
const ACTION_TRAVEL = 12;

// Glass action starts at zero scale (not opacity — material survives zero
// scale, not zero opacity) merging with the trigger within DIAL_BLEND, which
// stays shorter than the dial's gaps so only overlapping pieces flow together.
const RISE_FROM_SCALE = 0;
const DIAL_BLEND = 6;

/** How far into an action's arrival its label grows out of it, and from how far aside. */
const LABEL_AFTER = 0.45;
const LABEL_TRAVEL = 16;

/** A quarter turn on the trigger while the dial is open — a plus becomes a cross. */
const OPEN_ROTATION = 45;

/** How the menu is drawn: the platform's own shape, or rows with a glyph well. */
export type FabMenuAppearance = "platform" | "wells";

/** Which side of a menu row the glyph sits on. */
export type FabMenuIconPlacement = "leading" | "trailing";

/**
 * The metrics of each appearance, in points. Fixed rather than measured so
 * the panel's height — and with it the point it grows from — is known on the
 * first frame.
 */
interface MenuMetrics {
  width: number;
  radius: number;
  row: number;
  hairline: number;
  padding: number;
  icon: FabMenuIconPlacement;
}

const MENU_METRICS: Record<FabMenuAppearance, MenuMetrics> = {
  /* As wide and as round as the platform's own menus, with the glyph after
     the label and a hairline between rows, the way they draw it. */
  platform: {
    width: 250,
    radius: 26,
    row: 44,
    hairline: 1,
    padding: 6,
    icon: "trailing",
  },
  /* Tighter, with the glyph leading in a tinted well and each row its own
     pill — the shape of a menu an app designed rather than the system. */
  wells: {
    width: 224,
    radius: 22,
    row: 48,
    hairline: 0,
    padding: 6,
    icon: "leading",
  },
};

// A closed panel must be nothing, not something small — resting at a
// fraction of size would leave a visible box until the spring fully settles.
// So it starts/ends at zero and pops to MENU_FROM_SCALE over the spring's
// first sliver (MENU_POP_AT), so it still reads as growing from a size.
const MENU_FROM_SCALE = 0.3;
const MENU_POP_AT = 0.06;

/** The gap between the panel and the trigger — the group's `gap-3`. */
const GROUP_GAP = 12;

// Where the menu grows from: the trigger's centre, not the panel's own
// corner — scaling from the corner would grow out of thin air above the button.
function menuOrigin(
  placement: FabPlacement,
  metrics: MenuMetrics,
  width: number,
  count: number,
  size: FabSize,
): [number, number, number] {
  const height =
    metrics.padding * 2 +
    metrics.row * count +
    metrics.hairline * Math.max(0, count - 1);
  const half = SIZE_PX[size] / 2;
  const y = height + GROUP_GAP + half;
  if (placement === "bottom-left") return [half, y, 0];
  if (placement === "bottom-center") return [width / 2, y, 0];
  return [width - half, y, 0];
}

/** How the group lines its parts up under each placement. */
const GROUP_ALIGN: Record<FabPlacement, string> = {
  "bottom-right": "items-end",
  "bottom-center": "items-center",
  "bottom-left": "items-start",
};

/** The diameter of each size, in points — the radius the material rounds itself to. */
const SIZE_PX = { sm: 44, md: 54, lg: 64 } as const;

const fabVariants = tv({
  slots: {
    root: "items-center justify-center rounded-full",
    content: "flex-row items-center justify-center gap-2",
    label: "font-medium",
  },
  variants: {
    size: {
      sm: { root: "h-11 min-w-11", label: "text-sm" },
      md: { root: "h-14 min-w-14", label: "text-base" },
      lg: { root: "h-16 min-w-16", label: "text-lg" },
    },
    /* An icon-only button is a circle, so its width is its height and it takes
       no padding. Extended, it is a stadium and the padding is what makes it
       one. */
    extended: {
      true: {},
      false: {},
    },
    /* Only the label's colour is variant-specific now — the fill itself is
       always Glass (real material, or FAB_FALLBACK_CLASS's neutral card
       surface below), never a variant-tinted solid. */
    variant: {
      primary: { label: "text-primary-foreground" },
      secondary: { label: "text-secondary-foreground" },
      surface: { label: "text-foreground" },
      destructive: { label: "text-destructive-solid-foreground" },
    },
    disabled: {
      true: { root: "opacity-[0.64]" },
    },
    /* Whether real material is actually drawing this render (not an opt-in
       flag any more — see `useGlassMaterial`). Decides how disabled fades
       the button: fading the root would fade the material itself, which
       stops it drawing and does not come back, so a disabled real-glass
       button fades its content instead and leaves the root alone. */
    material: {
      true: {},
    },
  },
  compoundVariants: [
    {
      material: true,
      disabled: true,
      class: { root: "opacity-100", content: "opacity-[0.64]" },
    },
    { extended: true, size: "sm", class: { root: "px-4" } },
    { extended: true, size: "md", class: { root: "px-5" } },
    { extended: true, size: "lg", class: { root: "px-6" } },
    { extended: false, size: "sm", class: { root: "w-11" } },
    { extended: false, size: "md", class: { root: "w-14" } },
    { extended: false, size: "lg", class: { root: "w-16" } },
  ],
  defaultVariants: {
    size: "md",
    variant: "primary",
    extended: false,
    material: false,
  },
});

// Flat fallback for where real Liquid Glass can't draw (Android, older iOS,
// web, Reduce Transparency): neutral card + thin variant-tinted ring. Real
// material never reads this.
const FAB_FALLBACK_CLASS: Record<FabVariant, string> = {
  primary: "bg-card border border-border shadow-lg",
  secondary: "bg-card border border-secondary/60 shadow-lg",
  surface: "bg-card border border-border shadow-lg",
  destructive: "bg-card border border-destructive/60 shadow-lg",
};

type FabVariantProps = VariantProps<typeof fabVariants>;

/** How big the button is. */
export type FabSize = NonNullable<FabVariantProps["size"]>;
/** What the button is drawn in. */
export type FabVariant = NonNullable<FabVariantProps["variant"]>;

/** The theme token each variant's icon reads against. */
const CONTENT_COLOR_VAR: Record<FabVariant, string> = {
  primary: "--color-primary-foreground",
  destructive: "--color-destructive-solid-foreground",
  secondary: "--color-secondary-foreground",
  surface: "--color-foreground",
};

// Glass is never tinted (a tint turns it back into a flat fill), so the
// glyph carries the variant's colour instead — ordinary foreground, red on
// `destructive`.
const GLASS_CONTENT_COLOR_VAR: Record<FabVariant, string> = {
  primary: "--color-foreground",
  destructive: "--color-destructive",
  secondary: "--color-foreground",
  surface: "--color-foreground",
};

/** Where a floating button parks itself, given its offset. */
function anchor(placement: FabPlacement, offset: number) {
  const base = { position: "absolute" as const, bottom: offset };
  if (placement === "bottom-left") return { ...base, left: offset };
  if (placement === "bottom-center")
    return { ...base, alignSelf: "center" as const };
  return { ...base, right: offset };
}

/* -------------------------------------------------------------------------- *
 * Fab
 * -------------------------------------------------------------------------- */

export interface FabProps
  extends
    Omit<AnimatedPressableProps, "children" | "style" | "disabled">,
    Omit<FabVariantProps, "disabled"> {
  className?: string;
  /** The glyph. Sized by you — this is the one thing that should not guess. */
  icon?: ReactNode;
  /**
   * The label, which turns the circle into a stadium. Needs `extended`; a
   * label with nowhere to go is a label that gets clipped by the circle.
   */
  children?: ReactNode;
  /** Spell the action out beside the glyph. */
  extended?: boolean;
  /**
   * Pin it over the content, in a corner.
   *
   * Left out, it is an ordinary button in the flow — which is what you want
   * inside a `Fab.Group`, or when the screen already has somewhere for it to
   * sit.
   */
  placement?: FabPlacement;
  /** Distance from the edges when `placement` is set, in points. */
  offset?: number;
  /** Placement-aware view style. Press-state styling belongs in `className`. */
  style?: ViewProps["style"];
  disabled?: boolean;
  /**
   * A tick on press. Off by default — needs the optional `expo-haptics`, and
   * is silent without it.
   */
  haptics?: boolean;
  /** Required for an icon-only button. A lone glyph reads out as nothing. */
  accessibilityLabel?: string;
  /**
   * Passed straight to `Glass`'s own `tint` — lays this colour over the
   * surface (real material, its blur fallback, or the flat `FAB_FALLBACK_CLASS`
   * card) instead of leaving it neutral. Unset by default: `variant` already
   * carries the glyph's colour, and most Fabs read fine as the platform's own
   * neutral glass. Reach for it when one trigger should read as *the*
   * primary action — e.g. `useThemeColor("primary")`.
   */
  tintColor?: string;
}

const FabRoot = forwardRef<View, FabProps>(
  (
    {
      className,
      icon,
      children,
      extended = false,
      placement,
      offset = DEFAULT_OFFSET,
      size,
      variant,
      disabled = false,
      haptics = false,
      onPress,
      style,
      accessibilityState,
      tintColor,
      ...props
    },
    ref,
  ) => {
    const isDisabled = Boolean(disabled);
    // Whether real material actually draws this render — not an opt-in
    // flag any more. Where it cannot be drawn, `Glass` itself falls back to
    // FAB_FALLBACK_CLASS below.
    const material = useGlassMaterial();
    const resolvedVariant = variant ?? "primary";
    const { root, content, label } = fabVariants({
      size,
      variant,
      extended: extended && !!children,
      disabled: isDisabled,
      material,
    });

    const themed = useCSSVariable(
      (material ? GLASS_CONTENT_COLOR_VAR : CONTENT_COLOR_VAR)[resolvedVariant],
    );
    const contentColor = typeof themed === "string" ? themed : undefined;

    const handlePress = useCallback<
      NonNullable<AnimatedPressableProps["onPress"]>
    >(
      (event) => {
        if (haptics) selectionTick();
        onPress?.(event);
      },
      [haptics, onPress],
    );

    // A lone glyph reads out as nothing, and no caller should silently ship
    // a blank trigger — falls back to a plain "+", the glyph the button's
    // own shape already implies.
    const resolvedIcon = icon ?? (
      <PlusIcon size={Math.round(SIZE_PX[size ?? "md"] * 0.4)} />
    );

    const pressable = (
      <AnimatedPressable
        ref={ref}
        {...props}
        accessibilityRole="button"
        // Whatever the caller says about the button — a group's trigger says
        // whether it is expanded — with the disabled state kept authoritative.
        accessibilityState={{ ...accessibilityState, disabled: isDisabled }}
        disabled={isDisabled}
        onPress={handlePress}
        // The platform animates the glass under a touch; a second scale on
        // top of it would fight it.
        pressScale={material ? 1 : undefined}
        className="h-full w-full items-center justify-center"
      >
        <View className={content()}>
          {resolvedIcon}
          {extended && children ? (
            <Text
              className={label({
                className: material
                  ? resolvedVariant === "destructive"
                    ? "text-destructive"
                    : "text-foreground"
                  : undefined,
              })}
            >
              {children}
            </Text>
          ) : null}
        </View>
      </AnimatedPressable>
    );

    // Pressable is nested inside Glass, not under it: the platform only
    // tracks touches landing inside the real glass view for its swell/glow
    // effect. Diameter is stated as an explicit style rather than trusted to
    // `root()`'s Tailwind classes, since className never reaches the native
    // GlassView when Glass draws real material.
    const diameter = SIZE_PX[size ?? "md"];
    const isExtended = extended && !!children;
    return (
      <IconColorProvider color={contentColor}>
        <Glass
          interactive
          variant="regular"
          tint={tintColor}
          radius={diameter / 2}
          fallbackClassName={cn(
            FAB_FALLBACK_CLASS[resolvedVariant],
            isDisabled && "opacity-[0.64]",
          )}
          className={root({ className })}
          style={[
            { height: diameter, width: isExtended ? undefined : diameter },
            placement ? anchor(placement, offset) : null,
            style,
          ]}
        >
          {pressable}
        </Glass>
      </IconColorProvider>
    );
  },
);

FabRoot.displayName = "Fab";

/* -------------------------------------------------------------------------- *
 * Group — the speed dial
 * -------------------------------------------------------------------------- */

/** Whatever was written as a dial child, and the one prop a slot reaches for. */
type PressableChild = ReactElement<{
  onPress?: (event: GestureResponderEvent) => void;
}>;

/**
 * What opens out of the trigger: a column of buttons, one panel of rows, or
 * the platform's own menu.
 */
export type FabGroupLayout = "dial" | "menu" | "native";

/**
 * How big a hosted glyph is drawn in a platform menu row, in points.
 *
 * Stated rather than measured because it has to be: anything of ours inside
 * the native tree needs a definite size on both axes above it, and an icon
 * whose box the platform is left to work out is the crash this library has
 * already paid for twice.
 */
const NATIVE_ROW_ICON = 24;

interface FabGroupContextValue {
  /** 0 closed, 1 open. Every action reads it and its own index off it. */
  progress: SharedValue<number>;
  count: number;
  size: FabSize;
  /** Whether the trigger's real material is drawing, which the actions
   * unfold in too. */
  material: boolean;
  layout: FabGroupLayout;
  /** The menu's appearance and where its rows put the glyph. */
  appearance: FabMenuAppearance;
  iconPlacement: FabMenuIconPlacement;
  rowClassName?: string;
  close: () => void;
}

const FabGroupContext = createContext<FabGroupContextValue | null>(null);

function useFabGroup(part: string): FabGroupContextValue {
  const ctx = useContext(FabGroupContext);
  if (!ctx) throw new Error(`${part} must be used inside <Fab.Group>.`);
  return ctx;
}

export interface FabGroupProps extends Omit<ViewProps, "children"> {
  className?: string;
  /** The glyph on the trigger. */
  icon?: ReactNode;
  /** The trigger's label, if it should be extended while closed. */
  label?: string;
  /** `Fab.Action` children, in the order they should unfold. */
  children?: ReactNode;
  /** Controlled open state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Which corner of the *screen* the whole dial parks in. */
  placement?: FabPlacement;
  /** Distance from the screen's edges, in points. Add your safe-area inset. */
  offset?: number;
  /** Position the group against `placement`/`offset`. On by default; turn
   * off for a caller that already owns positioning itself and only wants
   * `placement` to pick the fan-out direction (both would apply and stack). */
  anchored?: boolean;
  /**
   * What opens out of the trigger. `dial` (default): column of round
   * buttons. `menu`: one panel of rows, platform-menu-shaped. `native`:
   * real SwiftUI/Compose menu — platform-drawn, so `className`/theme tokens
   * don't reach it and rows take `label`/`systemImage` instead of `icon`;
   * `open`/`onOpenChange` are inert on iOS (platform-owned) but honoured on
   * Android. Falls back to `menu` where the platform menu can't be drawn
   * (web, or `@expo/ui` missing).
   */
  layout?: FabGroupLayout;
  /** How a menu is drawn. `platform` (default) matches the platform's own
   * menu shape; `wells` is tighter with a leading tinted-well glyph and
   * pill rows. Menu layout only. */
  appearance?: FabMenuAppearance;
  /** Which side of a menu row the glyph sits on. Each appearance has its own default. */
  iconPlacement?: FabMenuIconPlacement;
  /** The menu panel's width in points. Each appearance has its own default. */
  menuWidth?: number;
  /** The menu panel's corner radius in points. Each appearance has its own default. */
  menuRadius?: number;
  /** Extra classes for the menu panel. */
  menuClassName?: string;
  /** Extra classes for every menu row. A row's own `className` comes after. */
  rowClassName?: string;
  size?: FabSize;
  variant?: FabVariant;
  disabled?: boolean;
  haptics?: boolean;
  /** Required — the trigger is a lone glyph until it is opened. */
  accessibilityLabel?: string;
  /** Turn the trigger's glyph a quarter circle while open — turns a plus
   * into a cross for free. Turn off for a glyph that means something at one
   * angle only. On by default. */
  rotateOnOpen?: boolean;
  /** Forwarded to the *trigger*'s own `Fab` only (see `FabProps.tintColor`)
   * — never the dial/menu's `Fab.Action` rows, which keep reading as
   * neutral/destructive regardless. */
  tintColor?: string;
}

// Close-catcher and dial are two absolutely positioned siblings in the
// group's own parent (catcher first, so the dial draws over it) — hence
// belongs in the screen's root container, which is what `offset` measures from.
const FabGroup = forwardRef<View, FabGroupProps>(
  (
    {
      className,
      icon,
      label,
      children,
      open: openProp,
      onOpenChange,
      placement = "bottom-right",
      offset = DEFAULT_OFFSET,
      anchored = true,
      layout = "dial",
      appearance = "platform",
      iconPlacement,
      menuWidth,
      menuRadius,
      menuClassName,
      rowClassName,
      size = "md",
      variant,
      disabled = false,
      haptics = false,
      rotateOnOpen = true,
      accessibilityLabel,
      style,
      tintColor,
      ...props
    },
    ref,
  ) => {
    const [internalOpen, setInternalOpen] = useState(false);
    const open = openProp ?? internalOpen;
    // Whether real material actually draws this render — decided once here
    // so the trigger, the actions and their motion all agree.
    const material = useGlassMaterial();

    const setOpen = useCallback(
      (next: boolean) => {
        if (openProp === undefined) setInternalOpen(next);
        onOpenChange?.(next);
      },
      [openProp, onOpenChange],
    );

    const actions = Children.toArray(children).filter(
      isValidElement,
    ) as PressableChild[];
    // Pulled out as a plain number before any worklet sees it — a worklet
    // referencing `actions.length` directly would drag the whole element
    // array (with its unserialisable fibres) onto the UI thread.
    const actionCount = actions.length;

    // Resolved before `layout` is read anywhere else: a native menu that
    // can't be drawn falls back to the panel, and everything downstream must
    // agree on the layout actually being drawn.
    const swiftMenu = layout === "native" ? getSwiftUIMenu() : null;
    const composeMenu =
      layout === "native" && !swiftMenu ? getComposeMenu() : null;
    const resolvedLayout: FabGroupLayout =
      layout === "native" && !swiftMenu && !composeMenu ? "menu" : layout;

    // Actions stay mounted while the spring runs back down, so closing is
    // the opening in reverse. `closing` is set the moment `open` drops and
    // cleared once the spring settles.
    const [closing, setClosing] = useState(false);
    // Noted during render rather than in an effect: an effect lands a frame
    // after the render that dropped `open`, and that frame would have no
    // actions in it — a blink, and a remount of the material mid-flight.
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
      setWasOpen(open);
      if (!open) setClosing(true);
    }
    const settle = useCallback(() => setClosing(false), []);
    const progress = useDerivedValue<number>(
      () =>
        withSpring(open ? 1 : 0, OPEN_SPRING, (finished) => {
          if (finished && !open) runOnJS(settle)();
        }),
      [open, settle],
    );
    const present = open || closing;

    const rotation = useAnimatedStyle(() => ({
      transform: [
        {
          rotate: `${interpolate(progress.value, [0, 1], [0, OPEN_ROTATION])}deg`,
        },
      ],
    }));

    const close = useCallback(() => setOpen(false), [setOpen]);

    const context = useMemo<FabGroupContextValue>(
      () => ({
        progress,
        count: actionCount,
        size,
        material,
        layout: resolvedLayout,
        appearance,
        iconPlacement: iconPlacement ?? MENU_METRICS[appearance].icon,
        rowClassName,
        close,
      }),
      [
        progress,
        actionCount,
        size,
        material,
        resolvedLayout,
        appearance,
        iconPlacement,
        rowClassName,
        close,
      ],
    );

    const toggle = useCallback(() => {
      if (haptics) selectionTick();
      setOpen(!open);
    }, [haptics, open, setOpen]);

    // An open dial owns the back button: back should shut it, not leave it
    // standing over the screen underneath.
    useBackHandler(open, close);

    const themedDestructive = useCSSVariable("--color-destructive");

    const Group = resolvedLayout === "dial" ? GlassContainer : View;

    // Sized here rather than left to the platform's matchContents, which
    // writes an axis back for good — a hosted view with nothing definite
    // above it has crashed this library before.
    const triggerSize = SIZE_PX[size];
    const triggerExtended = !!label;
    const triggerFrame = triggerExtended
      ? { height: triggerSize }
      : { width: triggerSize, height: triggerSize };

    // A lone glyph reads out as nothing, and no caller should silently ship
    // a blank trigger — falls back to a plain "+", which also gets the
    // documented "a plus becomes a cross" rotation for free below.
    const triggerIcon = icon ?? (
      <PlusIcon size={Math.round(triggerSize * 0.4)} />
    );

    const nativeTrigger = (
      <View
        // On iOS the menu owns the tap: a pressable in front of it would eat
        // the touch and the menu would never open. Android's is controlled, so
        // there the button is what opens it.
        pointerEvents={swiftMenu ? "none" : "auto"}
        style={triggerFrame}
      >
        <FabRoot
          icon={triggerIcon}
          extended={triggerExtended}
          size={size}
          variant={variant}
          disabled={disabled}
          tintColor={tintColor}
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled, expanded: open }}
          onPress={composeMenu ? toggle : undefined}
        >
          {label}
        </FabRoot>
      </View>
    );

    // No scrim over the page behind an open platform menu, per direct
    // request — this is only a safety-net close tap, syncing our `open`
    // state if the platform's own dismissal didn't (menu content isn't
    // promised an onDisappear).
    const nativeScrim = open ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={close}
        style={StyleSheet.absoluteFill}
      />
    ) : null;

    // SwiftUI's menu: the trigger goes through the `label` slot (view, not
    // just a string), so the button stays ours and only the menu is the
    // platform's. Open state isn't passed — SwiftUI owns it.
    if (swiftMenu) {
      const { Host, RNHostView, Menu, Button } = swiftMenu;
      const swiftModifiers = getSwiftUIModifiers();

      // SwiftUI reports nothing about menu open state directly, but builds
      // content only once presented — so the first row's onAppear raises
      // the close-catcher. Every row (not just the first) carries the
      // teardown, since whichever row SwiftUI tears down first has to be
      // able to bring the catcher down.
      const itemModifiers = (item: Partial<FabActionProps>, index: number) => {
        const list: unknown[] = [];
        if (item.disabled && swiftModifiers?.disabled) {
          list.push(swiftModifiers.disabled(true));
        }
        if (index === 0 && swiftModifiers?.onAppear) {
          list.push(swiftModifiers.onAppear(() => setOpen(true)));
        }
        if (swiftModifiers?.onDisappear) {
          list.push(swiftModifiers.onDisappear(() => setOpen(false)));
        }
        return list.length > 0 ? list : undefined;
      };

      return (
        <>
          {nativeScrim}
          <NativeHost
            host={Host}
            matchContents={triggerExtended ? { horizontal: true } : false}
            ignoreSafeArea="keyboard"
            style={[anchor(placement, offset), triggerFrame, style]}
            {...props}
          >
            <Menu
              label={<RNHostView matchContents>{nativeTrigger}</RNHostView>}
            >
              {actions.map((action, index) => {
                const item = action.props as Partial<FabActionProps>;
                return (
                  <Button
                    key={index}
                    label={item.label ?? ""}
                    systemImage={item.systemImage}
                    role={item.destructive ? "destructive" : "default"}
                    // Picking a row closes the menu, so the close-catcher has
                    // to come down with it rather than waiting to be told the
                    // content went away.
                    onPress={
                      item.disabled
                        ? undefined
                        : () => {
                            close();
                            item.onPress?.();
                          }
                    }
                    modifiers={itemModifiers(item, index)}
                  />
                );
              })}
            </Menu>
          </NativeHost>
        </>
      );
    }

    // Compose's dropdown menu — unlike SwiftUI's, this one takes the open
    // state rather than owning it, so `open`/`onOpenChange` work here.
    if (composeMenu) {
      const {
        Host,
        RNHostView,
        Text: ComposeText,
        DropdownMenu,
        DropdownMenuItem,
      } = composeMenu;
      const destructiveColor =
        typeof themedDestructive === "string" ? themedDestructive : undefined;

      return (
        <>
          {nativeScrim}
          <NativeHost
            host={Host}
            matchContents={triggerExtended ? { horizontal: true } : false}
            ignoreSafeArea="keyboard"
            style={[anchor(placement, offset), triggerFrame, style]}
            {...props}
          >
            <DropdownMenu expanded={open} onDismissRequest={close}>
              <DropdownMenu.Trigger>
                <RNHostView matchContents>{nativeTrigger}</RNHostView>
              </DropdownMenu.Trigger>
              <DropdownMenu.Items>
                {actions.map((action, index) => {
                  const item = action.props as Partial<FabActionProps>;
                  return (
                    <DropdownMenuItem
                      key={index}
                      enabled={!item.disabled}
                      elementColors={
                        item.destructive && destructiveColor
                          ? { textColor: destructiveColor }
                          : undefined
                      }
                      onClick={() => {
                        close();
                        item.onPress?.();
                      }}
                    >
                      {item.icon ? (
                        <DropdownMenuItem.LeadingIcon>
                          <RNHostView
                            matchContents
                            style={{
                              width: NATIVE_ROW_ICON,
                              height: NATIVE_ROW_ICON,
                            }}
                          >
                            <View
                              style={{
                                width: NATIVE_ROW_ICON,
                                height: NATIVE_ROW_ICON,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {item.icon}
                            </View>
                          </RNHostView>
                        </DropdownMenuItem.LeadingIcon>
                      ) : null}
                      <DropdownMenuItem.Text>
                        <ComposeText>{item.label ?? ""}</ComposeText>
                      </DropdownMenuItem.Text>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenu.Items>
            </DropdownMenu>
          </NativeHost>
        </>
      );
    }

    // Two siblings (catcher first, dial after — later sibling draws/receives
    // touches on top), not a portal: portalled content mounts at the app
    // root and only unmounts with its declaring component, so a group on a
    // screen a stack keeps mounted kept drawing over every screen pushed
    // after it, open or closed.
    return (
      <>
        {open ? (
          // Catches the tap that closes the dial, and says it is modal —
          // no scrim drawn over the page behind it, per direct request.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        <FabGroupContext.Provider value={context}>
          {/* A glass dial's pieces merge while they overlap — the actions are
              one blob with the trigger until they rise clear of it. */}
          <Group
            ref={ref}
            spacing={
              material && resolvedLayout === "dial" ? DIAL_BLEND : undefined
            }
            className={cn(
              resolvedLayout === "menu" || resolvedLayout === "dial"
                ? GROUP_ALIGN[placement]
                : "items-end",
              "gap-3",
              className,
            )}
            style={[anchored ? anchor(placement, offset) : null, style]}
            {...props}
          >
            {/* Mounted only while open, and while closing: a column of
                actions kept alive behind the trigger would still be in the
                accessibility tree, and a screen reader would walk into four
                buttons nobody can see. */}
            {present && resolvedLayout === "menu" ? (
              <FabMenu
                progress={progress}
                placement={placement}
                size={size}
                material={material}
                appearance={appearance}
                width={menuWidth}
                radius={menuRadius}
                className={menuClassName}
              >
                {actions}
              </FabMenu>
            ) : null}
            {present && resolvedLayout === "dial"
              ? actions.map((action, index) => (
                  <FabActionSlot key={index} index={index}>
                    {action}
                  </FabActionSlot>
                ))
              : null}

            <FabRoot
              icon={
                rotateOnOpen ? (
                  <Animated.View style={rotation}>{triggerIcon}</Animated.View>
                ) : (
                  triggerIcon
                )
              }
              extended={!!label && !open}
              size={size}
              variant={variant}
              disabled={disabled}
              tintColor={tintColor}
              accessibilityLabel={accessibilityLabel}
              accessibilityState={{ disabled, expanded: open }}
              onPress={toggle}
            >
              {label}
            </FabRoot>
          </Group>
        </FabGroupContext.Provider>
      </>
    );
  },
);

FabGroup.displayName = "Fab.Group";

/**
 * The menu panel: one surface, springing out of the trigger's corner.
 *
 * It scales up from that corner rather than fading in, and the two are not
 * interchangeable: the material cannot be faded — at zero it stops drawing
 * and does not come back — and a panel growing out of the button is what
 * says the button opened. The rows inside fade in on the dial's own stagger,
 * nearest the trigger first.
 */
function FabMenu({
  progress,
  placement,
  size,
  material,
  appearance,
  width: widthProp,
  radius: radiusProp,
  className,
  children,
}: {
  /** The dial's own 0-to-1, so the panel and its unmount cannot disagree. */
  progress: SharedValue<number>;
  placement: FabPlacement;
  size: FabSize;
  /** Whether the trigger's real material is drawing. */
  material: boolean;
  appearance: FabMenuAppearance;
  width?: number;
  radius?: number;
  className?: string;
  children: PressableChild[];
}) {
  const metrics = MENU_METRICS[appearance];
  const width = widthProp ?? metrics.width;
  const radius = radiusProp ?? metrics.radius;

  // Rides the group's own spring rather than a separate one — a second,
  // faster spring used to race the unmount timer, leaving a collapsed box
  // above the trigger until the slower one finally caught up. Scale, not
  // opacity: the material survives a zero scale but not a zero opacity.
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(
          progress.value,
          [0, MENU_POP_AT, 1],
          [0, MENU_FROM_SCALE, 1],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  return (
    <Animated.View
      style={[
        style,
        {
          transformOrigin: menuOrigin(
            placement,
            metrics,
            width,
            children.length,
            size,
          ),
        },
      ]}
    >
      <Glass
        interactive
        radius={radius}
        fallbackClassName="border border-border bg-popover shadow-lg"
        className={cn(
          appearance === "wells" ? "p-1.5" : "py-1.5",
          material ? null : "shadow-lg",
          className,
        )}
        style={{ width }}
      >
        {children.map((action, index) => (
          <FabActionSlot
            key={index}
            index={index}
            separator={metrics.hairline > 0 && index > 0}
          >
            {action}
          </FabActionSlot>
        ))}
      </Glass>
    </Animated.View>
  );
}

/**
 * How far along its own arrival an action is, from the dial's one progress.
 *
 * The stagger runs bottom-up: the action nearest the trigger arrives first,
 * which is the order a hand travelling away from the button meets them in.
 */
function slotProgress(progress: number, count: number, index: number): number {
  "worklet";
  // A short lag per action rather than a full turn each: the actions leave
  // the trigger nearly together and settle nearly together, so a later one
  // does not rise through a slot an earlier one is already sitting in.
  const from = (count - 1 - index) * STAGGER;
  const to = from + 1 - STAGGER * Math.max(0, count - 1);
  // Spring overshoot is added on top of the clamped window (not read
  // through it) so each button still bounces rather than stopping dead.
  const within = interpolate(
    progress,
    [from, Math.min(1, to)],
    [0, 1],
    Extrapolation.CLAMP,
  );
  return within + Math.max(0, progress - 1);
}

/** The same progress, decelerating into 1 and never past it — for size and opacity. */
function settled(t: number): number {
  "worklet";
  return Easing.out(Easing.cubic)(Math.min(1, Math.max(0, t)));
}

/** Which slot an action is in — what it needs to know to animate itself. */
const FabSlotContext = createContext<number>(0);

/**
 * One action's slot in the unfolding.
 *
 * The stagger runs bottom-up: the action nearest the trigger arrives first,
 * which is the order a hand travelling away from the button meets them in.
 */
function FabActionSlot({
  index,
  separator = false,
  children,
}: {
  index: number;
  /** A hairline above the slot — a menu row's, never a dial button's. */
  separator?: boolean;
  children: PressableChild;
}) {
  const {
    progress,
    count,
    material: groupMaterial,
    layout,
    close,
  } = useFabGroup("Fab.Action");
  // A menu's rows are content on one panel, not glass of their own, so they
  // may fade; a dial's actions are each their own material.
  const material = groupMaterial && layout === "dial";

  // Wraps onPress to close the dial regardless of what's in the slot — a
  // plain `Fab` written as a child knows nothing about the dial and would
  // otherwise run its action with the dial left open.
  const { onPress } = children.props;
  const child = onPress
    ? cloneElement(children, {
        onPress: (event: GestureResponderEvent) => {
          close();
          onPress(event);
        },
      })
    : children;

  // Glass never fades here — material stuck at zero opacity never comes
  // back, so a glass dial action animates its own rise instead (see
  // Fab.Action); the slot only fades a plain, non-material action.
  const style = useAnimatedStyle(() => {
    if (material) return {};
    const t = slotProgress(progress.value, count, index);
    return {
      opacity: settled(t),
      transform: [{ translateY: interpolate(t, [0, 1], [ACTION_TRAVEL, 0]) }],
    };
  });

  return (
    <FabSlotContext.Provider value={index}>
      <Animated.View style={style}>
        {separator ? <View className="mx-4 h-px bg-border" /> : null}
        {child}
      </Animated.View>
    </FabSlotContext.Provider>
  );
}

/* -------------------------------------------------------------------------- *
 * Action
 * -------------------------------------------------------------------------- */

export interface FabActionProps extends Omit<ViewProps, "children"> {
  className?: string;
  /** The glyph. */
  icon?: ReactNode;
  /**
   * The glyph for a native menu row, as an SF Symbol name.
   *
   * `layout="native"` only, and iOS only — SwiftUI names its symbols rather
   * than taking a view for them, so `icon` cannot cross over. Ignored
   * everywhere else, so a group can carry both and be right on either path.
   */
  systemImage?: string;
  /** What it does, beside the glyph. A column of unlabelled circles is a quiz. */
  label?: string;
  onPress?: () => void;
  disabled?: boolean;
  /** Draws it in the destructive colour, for the one that removes something. */
  destructive?: boolean;
  /** Extra classes for the label — the chip in a dial, the row's text in a menu. */
  labelClassName?: string;
  /**
   * Tints this action's own icon background (see `FabProps.tintColor`) —
   * `layout="dial"` only. A menu row has no icon well of its own to tint,
   * and a native row isn't drawn by this component at all (SwiftUI/Compose
   * reads `systemImage`/`label` directly), so this is ignored everywhere
   * but the dial.
   */
  tintColor?: string;
}

// One choice in an open dial. Label is its own chip (not plain text) since
// the background behind it is whatever the unscrimmed screen shows. Pressing
// closes the dial before running the action — otherwise the dial stays up
// over whatever the action just did, reading as unregistered.
const FabAction = forwardRef<View, FabActionProps>(
  (
    {
      className,
      icon,
      // Read off the element by a native group, never rendered here.
      systemImage: _systemImage,
      label,
      onPress,
      disabled = false,
      destructive = false,
      labelClassName,
      tintColor,
      ...props
    },
    ref,
  ) => {
    const {
      progress,
      count,
      size,
      material: groupMaterial,
      layout,
      appearance,
      iconPlacement,
      rowClassName,
      close,
    } = useFabGroup("Fab.Action");
    // A dial action rises/rises-and-blends only when the trigger itself is
    // really drawing material — a menu row never is (see FabActionSlot).
    const material = groupMaterial && layout === "dial";
    const index = useContext(FabSlotContext);
    const [pressed, setPressed] = useState(false);

    // Glass dial action rises out of the trigger, starting small and one
    // blob with it inside the glass container until it pulls free. Distance
    // is computed from fixed sizes, never measured.
    const actionSize: FabSize = size === "lg" ? "md" : "sm";
    const rise =
      (count - 1 - index) * (SIZE_PX[actionSize] + GROUP_GAP) +
      GROUP_GAP +
      SIZE_PX[size] / 2 +
      SIZE_PX[actionSize] / 2;
    // Travel follows the spring, overshoot and all; size settles without it.
    const buttonStyle = useAnimatedStyle(() => {
      const t = slotProgress(progress.value, count, index);
      return {
        transform: [
          { translateY: interpolate(t, [0, 1], [rise, 0]) },
          { scale: interpolate(settled(t), [0, 1], [RISE_FROM_SCALE, 1]) },
        ],
      };
    });
    const chipStyle = useAnimatedStyle(() => {
      const t = slotProgress(progress.value, count, index);
      // Rides up with its button, then grows out of it once the button is
      // most of the way to its slot.
      const late = settled(interpolate(t, [LABEL_AFTER, 1], [0, 1], "clamp"));
      return {
        transform: [
          { translateY: interpolate(t, [0, 1], [rise, 0]) },
          { translateX: interpolate(late, [0, 1], [LABEL_TRAVEL, 0]) },
          { scale: interpolate(late, [0, 1], [RISE_FROM_SCALE, 1]) },
        ],
      };
    });

    const handlePress = useCallback(() => {
      close();
      onPress?.();
    }, [close, onPress]);

    const themedRow = useCSSVariable(
      destructive ? "--color-destructive" : "--color-foreground",
    );
    const rowColor = typeof themedRow === "string" ? themedRow : undefined;

    // Menu row: press tints rather than scales (a shrinking row inside a
    // static panel looks detached), via React state since it's a toggle, not a curve.
    if (layout === "menu") {
      const wells = appearance === "wells";
      const glyph = wells ? (
        <View
          className={cn(
            "h-8 w-8 items-center justify-center rounded-full",
            destructive ? "bg-destructive/15" : "bg-foreground/10",
          )}
        >
          {icon}
        </View>
      ) : (
        icon
      );
      return (
        <IconColorProvider color={rowColor}>
          <AnimatedPressable
            ref={ref}
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={handlePress}
            onPressIn={() => setPressed(true)}
            onPressOut={() => setPressed(false)}
            pressScale={1}
            className={cn(
              "flex-row items-center gap-3",
              wells ? "h-12 rounded-2xl px-2" : "h-11 px-4",
              iconPlacement === "trailing" ? "justify-between" : null,
              pressed && "bg-foreground/10",
              disabled && "opacity-40",
              rowClassName,
              className,
            )}
            {...props}
          >
            {iconPlacement === "leading" ? glyph : null}
            <Text
              className={cn(
                "shrink",
                destructive ? "text-destructive" : "text-foreground",
                labelClassName,
              )}
              numberOfLines={1}
            >
              {label}
            </Text>
            {iconPlacement === "trailing" ? glyph : null}
          </AnimatedPressable>
        </IconColorProvider>
      );
    }

    return (
      <View className="flex-row items-center justify-end gap-3" {...props}>
        {label ? (
          // The chip is in the same material as the button beside it, so a
          // glass dial is glass all the way across and not glass with paper
          // labels. Without the material it is the popover surface it was.
          material ? (
            <Animated.View style={chipStyle}>
              <Glass
                radius={8}
                fallbackClassName="bg-popover shadow-sm"
                className="px-2.5 py-1"
              >
                <Text
                  size="sm"
                  className={cn("text-foreground", labelClassName)}
                >
                  {label}
                </Text>
              </Glass>
            </Animated.View>
          ) : (
            <View className="rounded-lg bg-popover px-2.5 py-1 shadow-sm">
              <Text size="sm" className={cn("text-foreground", labelClassName)}>
                {label}
              </Text>
            </View>
          )
        ) : null}
        <Animated.View style={material ? buttonStyle : undefined}>
          <FabRoot
            ref={ref}
            icon={icon}
            // A step down from the trigger, so the trigger stays the one that
            // leads even while the dial it opened is on screen.
            size={actionSize}
            variant={destructive ? "destructive" : "surface"}
            tintColor={tintColor}
            disabled={disabled}
            accessibilityLabel={label}
            onPress={handlePress}
            className={className}
          />
        </Animated.View>
      </View>
    );
  },
);

FabAction.displayName = "Fab.Action";

export const Fab = Object.assign(FabRoot, {
  Group: FabGroup,
  Action: FabAction,
});
