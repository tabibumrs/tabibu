import {
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewProps,
} from "react-native";
import { useCSSVariable } from "uniwind";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  FadeIn,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useComposedEventHandler,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tv } from "tailwind-variants";
import {
  NativeHost,
  getComposeModifiers,
  getNativeUI,
  getSwiftUIModifiers,
} from "@/lib/native";
import { useDesignToken } from "@/hooks/use-theme-size";
import { Glass } from "@/components/ui/glass";
import { XIcon } from "@/components/ui/icons";
import { ModalPortal } from "@/components/ui/portal";
import { Scrim } from "@/components/ui/scrim";
import { Text, textChildren } from "@/components/ui/text";
import { useBackHandler } from "@/hooks/use-back-handler";
import { cn } from "@/lib/cn";
import { impactKnock } from "@/lib/haptics";

/** One spring for arrive/snap-back/leave (not three separate ones), slightly
 * under critically damped so it settles without overshoot, and slower than a
 * toggle's 300ms since this is screen-transition-scale movement. */
const SPRING = { duration: 420, dampingRatio: 0.9 } as const;

// Clamped: an overshoot past the bottom on the way out flashes a gap under
// the sheet.
const EXIT_SPRING = {
  duration: 380,
  dampingRatio: 1,
  overshootClamping: true,
} as const;

const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 800;

// Multi-detent flick tuning: a release faster than FLICK_VELOCITY nudges the
// landing choice by FLICK_NUDGE points toward the next detent. Deliberately
// not project(velocity)'s extrapolation — that formula would fly a brisk
// flick past the nearby detent straight to dismissed.
const FLICK_VELOCITY = 500;
const FLICK_NUDGE = 60;

// Where a flick would rest if it kept decelerating (Apple's exponential-decay
// form) — so a fast downward flick can dismiss without also covering the
// full DISMISS_DISTANCE.
function project(velocity: number): number {
  "worklet";
  const decelerationRate = 0.998;
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

// Layout only (position, spacing, corner radius) — surface fill lives on
// `Glass` instead, kept separate because this class also reaches the drag
// handle and content padding.
const sheetVariants = tv({
  base: "px-2 pt-2",
  variants: {
    detached: {
      // Docked: bottom edge is continuous with the screen, so no rule drawn there.
      false: "rounded-t-3xl",
      // Floating: all four edges are real, so all four corners round.
      true: "mx-4 mb-6 rounded-3xl",
    },
  },
  defaultVariants: {
    detached: false,
  },
});

// Fallback for the one frame before useCSSVariable resolves the active
// theme's --radius-3xl (some themes redefine it, e.g. 28px/32px).
const DEFAULT_SHEET_RADIUS = 24; //to be replaced with https://github.com/rbayuokt/expo-screen-corners

interface BottomSheetContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const BottomSheetContext = createContext<BottomSheetContextValue | null>(null);

function useBottomSheet(component: string): BottomSheetContextValue {
  const context = useContext(BottomSheetContext);
  if (!context) {
    throw new Error(`${component} must be used within a <BottomSheet>`);
  }
  return context;
}

export interface BottomSheetProps {
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
  /** Present the platform's own sheet (requires optional `@expo/ui`; no-op
   * without it). Theme tokens/className/drag handle on `BottomSheet.Content`
   * don't apply to the chrome — the platform draws the container. */
  native?: boolean;
  /**
   * Heights the native sheet can rest at. Omit to size to the content.
   * `{ fraction }` and `{ height }` are iOS-only; Android snaps them to the
   * nearest of `half` / `full`.
   */
  snapPoints?: ("half" | "full" | { fraction: number } | { height: number })[];
  /** Paint the native sheet a solid colour instead of its default translucent
   * material — for a sheet that's the app's own surface rather than laid
   * over content worth glimpsing through. `true` uses the theme's popover
   * surface; a string paints that colour. No-op without `native`; iOS below
   * 16.4 keeps its material regardless. */
  nativeBackground?: boolean | string;
}

/**
 * Roughly how tall the platform will make the sheet at a given detent, as a
 * fraction of the screen. Approximate on purpose — it is used as a floor for
 * the content, not as the sheet's real height, which the platform owns.
 */
const DETENT_FRACTION = { half: 0.5, full: 0.9 } as const;

// How long to treat a dismissal *we* asked for as still in flight: the
// platform only reports reader-initiated dismissals, not ones we requested,
// so a timer stands in comfortably past the system's own sheet transition
// (better a present held slightly too long than dropped by the platform).
const NATIVE_DISMISS_MS = 400;

/**
 * Height the content should at least fill for a given set of detents —
 * without it the platform centres undersized content inside the taller
 * sheet instead of leaving it at the top. Exported so column layouts (list +
 * composer needing `flex-1`) can use the same number rather than recomputing
 * the platform's detents themselves.
 */
export function bottomSheetDetentHeight(
  snapPoints: BottomSheetProps["snapPoints"],
  screenHeight: number,
): number | undefined {
  if (!snapPoints?.length) return undefined;

  // The sheet opens at its first detent, so that is the one to fill.
  const first = snapPoints[0];
  if (first === "half" || first === "full") {
    return screenHeight * DETENT_FRACTION[first];
  }
  if (typeof first === "object" && "fraction" in first) {
    return screenHeight * first.fraction;
  }
  if (typeof first === "object" && "height" in first) return first.height;
  return undefined;
}

// Paints the native sheet's own surface (grabber strip + safe-area inset
// included) rather than just the content background, which would leave the
// sheet two-tone. SwiftUI/Compose have no shared vocabulary for this, so each
// toolkit is asked in its own terms.
function nativeSheetSurface(color: string): unknown[] | undefined {
  const swiftUI = getSwiftUIModifiers();
  if (swiftUI) return [swiftUI.presentationBackground(color)];

  const compose = getComposeModifiers();
  if (compose) return [compose.background(color)];

  return undefined;
}

/**
 * Set by the root so Content knows the platform is drawing the sheet, and with
 * which detents. Null means the styled sheet renders.
 */
const NativeSheetContext = createContext<{
  nativeUI: NonNullable<ReturnType<typeof getNativeUI>>;
  snapPoints: BottomSheetProps["snapPoints"];
  background: BottomSheetProps["nativeBackground"];
} | null>(null);

// Wiring between the sheet's drag and a scrolling body inside it — set by
// Content, filled in by Body.
// Taken off the factory rather than imported by name: the package's exported
// `NativeGesture` type isn't the one Gesture.Native() actually returns.
type ScrollGesture = ReturnType<typeof Gesture.Native>;

const SheetSurfaceContext = createContext<{
  scrollGesture: ScrollGesture;
  scrollOffset: SharedValue<number>;
  hasScrollable: SharedValue<boolean>;
} | null>(null);

function BottomSheetRoot({
  children,
  open,
  onOpenChange,
  defaultOpen = false,
  native,
  snapPoints,
  nativeBackground,
}: BottomSheetProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isControlled = open !== undefined;
  const resolvedOpen = isControlled ? open : internalOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const context = useMemo(
    () => ({ open: resolvedOpen, setOpen }),
    [resolvedOpen, setOpen],
  );

  const nativeUI = native ? getNativeUI() : null;
  const nativeSheet = useMemo(
    () =>
      nativeUI ? { nativeUI, snapPoints, background: nativeBackground } : null,
    [nativeBackground, nativeUI, snapPoints],
  );

  return (
    <BottomSheetContext.Provider value={context}>
      <NativeSheetContext.Provider value={nativeSheet}>
        {children}
      </NativeSheetContext.Provider>
    </BottomSheetContext.Provider>
  );
}

interface BottomSheetTriggerProps {
  children: ReactElement<{ onPress?: (...args: unknown[]) => void }>;
}

function BottomSheetTrigger({ children }: BottomSheetTriggerProps) {
  const { setOpen } = useBottomSheet("BottomSheet.Trigger");
  if (!isValidElement(children)) return children;

  return cloneElement(children, {
    onPress: (...args: unknown[]) => {
      children.props.onPress?.(...args);
      setOpen(true);
    },
  });
}

export interface BottomSheetContentProps extends ViewProps {
  className?: string;
  /** Tap on the backdrop closes the sheet. Default true. */
  dismissible?: boolean;
  /** Close button in the top trailing corner. On by default; ignored by the
   * native sheet, which has its own dismiss affordances. */
  showClose?: boolean;
  /** Drag handle at the top. On by default; turn off when a wrapping
   * component draws its own handle on its own material instead. */
  showGrabber?: boolean;
  /** Float the sheet clear of screen edges (card-over-app) instead of
   * docking to the bottom (drawer-out-of-app) — all four corners round and
   * the bottom border returns. On by default (iOS 26/27's own floating-sheet
   * look); set false to dock instead. Ignored by the native sheet. */
  detached?: boolean;
  /** Frost the backdrop instead of dimming it (needs optional `expo-blur`;
   * dims without it). Reduce Transparency always gets an opaque backdrop. */
  blur?: boolean;
  /**
   * How tall the sheet opens. `auto` sizes to content; `half`/`full` fix the
   * height for content that needs the room (list/form/document). Clamped to
   * leave the status bar clear. Maps onto the native sheet's own detents.
   */
  size?: "auto" | "half" | "full";
  /** Multiple resting heights for the *styled* sheet only, as fractions of
   * screen height (0-1) — a drag releases at whichever is nearest, matching
   * how the native sheet's own `snapPoints` (root prop) works there.
   * Overrides `size` when given; ignored by the native sheet. */
  detents?: number[];
  /** Confine the drag gesture to the grabber handle instead of the whole
   * sheet, so content is a plain scrollable surface with no handoff needed.
   * Off by default; turn on for a body whose scrolling loses the
   * scroll-vs-drag negotiation (observed on Android in nested scrollable
   * forms). Implies a visible grabber regardless of `showGrabber`. */
  dragHandleOnly?: boolean;
  children?: ReactNode;
}

/**
 * Fractions of the screen the sized sheets aim for. `full` is not 1: a sheet
 * that reached the top would have nothing behind it to read as laid *over*,
 * and the gap is what says the app is still there underneath.
 */
const SIZE_FRACTION = { half: 0.5, full: 0.94 } as const;

function BottomSheetContent({
  className,
  dismissible = true,
  showClose = true,
  showGrabber = true,
  detached = true,
  blur = false,
  size = "auto",
  detents,
  dragHandleOnly = false,
  children,
  ...props
}: BottomSheetContentProps) {
  const context = useBottomSheet("BottomSheet.Content");
  const { open, setOpen } = context;
  const nativeSheet = useContext(NativeSheetContext);
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();

  // Clamped so content doesn't run under the status bar/notch at the sheet's tallest.
  const sizeCeiling = screenHeight - insets.top - (detached ? 24 : 8);

  // Pixel heights per detent, in caller order — detentHeights[0] is the
  // detent the sheet opens at. Null when `detents` is omitted, falling back
  // to the single-height `size` behavior below.
  const detentHeights = useMemo(() => {
    if (!detents || detents.length === 0) return null;
    return detents.map((fraction) =>
      Math.min(screenHeight * fraction, sizeCeiling),
    );
  }, [detents, screenHeight, sizeCeiling]);

  // The box is always sized to the tallest detent — it reveals shorter
  // detents by translating up, never by growing.
  const tallestDetentHeight = useMemo(() => {
    if (!detentHeights) return null;
    return Math.max(...detentHeights);
  }, [detentHeights]);

  // Rest position per detent: tallest rests at 0, a shorter one is pushed
  // down by the difference so only its own height shows.
  const detentTargets = useMemo(() => {
    if (!detentHeights || tallestDetentHeight == null) return null;
    return detentHeights.map((height) => tallestDetentHeight - height);
  }, [detentHeights, tallestDetentHeight]);

  const sizedHeight =
    tallestDetentHeight ??
    (size === "auto"
      ? undefined
      : Math.min(screenHeight * SIZE_FRACTION[size], sizeCeiling));

  // Starts off screen and springs to detentTargets[0] (or 0). Previously
  // started at rest via a SlideInDown layout animation, but the backdrop is
  // interpolated from translateY, and a layout animation that doesn't replay
  // on remount (two sheets sharing a portal) left translateY at zero with a
  // fully opaque scrim stuck over an empty screen. Reduced motion starts at
  // rest since there's no travel to make.
  const translateY = useSharedValue(
    reducedMotion ? (detentTargets?.[0] ?? 0) : screenHeight,
  );
  const closeTint = useCSSVariable("--color-muted-foreground");
  // Matches sheetVariants' rounded-*-3xl exactly on every theme (several redefine this token).
  const sheetRadius = useDesignToken("--radius-3xl") || DEFAULT_SHEET_RADIUS;
  // Native branch only: the platform draws that sheet's container, so a
  // token can only reach it as a colour, never a class.
  const popoverSurface = useCSSVariable("--color-popover");

  // Built here (not in Body) because the drag gesture below has to name it
  // before children mount; with no Body it's simply never attached.
  const scrollGesture = useMemo(() => Gesture.Native(), []);
  const scrollOffset = useSharedValue(0);
  const hasScrollable = useSharedValue(false);

  const close = useCallback(() => setOpen(false), [setOpen]);

  // The sheet closes on the Android back button while it is up, the same as a
  // backdrop tap — but only when it is dismissible.
  useBackHandler(open && dismissible, close);

  // Keeps the sheet mounted past `open` going false: closing springs
  // translateY down and clears `presented` from the spring's completion
  // callback, so the tree unmounts after the movement rather than during it.
  // A reopen mid-exit just cancels the spring and catches the same sheet on
  // its way down, instead of racing a second mount against the old exit.
  const [presented, setPresented] = useState(open);

  useEffect(() => {
    if (open) {
      cancelAnimation(translateY);
      // Caller's first-listed detent, matching bottomSheetDetentHeight's
      // native-branch convention; 0 for a single-detent sheet.
      const initialRest = detentTargets?.[0] ?? 0;
      if (!presented) {
        // Fresh mount only — a sheet still on screen must not reset under the finger.
        translateY.value = reducedMotion ? initialRest : screenHeight;
        setPresented(true);
        return;
      }
      translateY.value = reducedMotion
        ? withTiming(initialRest, { duration: 150 })
        : withSpring(initialRest, SPRING);
      return;
    }

    if (!presented) return;

    const land = (finished?: boolean) => {
      "worklet";
      if (finished) runOnJS(setPresented)(false);
    };
    translateY.value = reducedMotion
      ? withTiming(screenHeight, { duration: 150 }, land)
      : withSpring(screenHeight, EXIT_SPRING, land);
  }, [open, presented, reducedMotion, screenHeight, translateY, detentTargets]);

  // UIKit refuses to present a sheet while the previous one is still
  // dismissing and drops the request rather than queuing it, so a
  // close-then-open leaves nothing on screen. `nativePresented` is driven
  // from here instead of straight from `open`, holding a present until the
  // dismissal ends — signaled by the platform's own report for a
  // reader-initiated close, or by {@link NATIVE_DISMISS_MS} for one we
  // requested ourselves (which the platform never reports back).
  const [nativePresented, setNativePresented] = useState(open);
  const nativeOnScreen = useRef(open);
  const nativeDismissing = useRef(false);
  const nativeDismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  /** The dismissal is over: let a held present through, if one is waiting. */
  const endNativeDismissal = useCallback(() => {
    if (nativeDismissTimer.current !== null) {
      clearTimeout(nativeDismissTimer.current);
      nativeDismissTimer.current = null;
    }
    if (!nativeDismissing.current) return;
    nativeDismissing.current = false;

    if (openRef.current) {
      nativeOnScreen.current = true;
      setNativePresented(true);
    }
  }, []);

  useEffect(() => {
    if (!nativeSheet) return;

    if (open) {
      if (nativeDismissing.current) return;
      nativeOnScreen.current = true;
      setNativePresented(true);
      return;
    }

    // Only a sheet the platform still has on screen can be in the middle of
    // leaving. One the reader already swiped away has reported itself gone.
    if (nativeOnScreen.current) {
      nativeOnScreen.current = false;
      nativeDismissing.current = true;
      if (nativeDismissTimer.current !== null)
        clearTimeout(nativeDismissTimer.current);
      nativeDismissTimer.current = setTimeout(
        endNativeDismissal,
        NATIVE_DISMISS_MS,
      );
    }
    setNativePresented(false);
  }, [endNativeDismissal, nativeSheet, open]);

  useEffect(
    () => () => {
      if (nativeDismissTimer.current !== null)
        clearTimeout(nativeDismissTimer.current);
    },
    [],
  );

  const onNativeDismiss = useCallback(() => {
    // The platform reporting that its sheet has gone. Whatever asked for it,
    // there is nothing on screen now.
    nativeOnScreen.current = false;

    // Ours, or the reader's? A dismissal we asked for hands the queue back
    // ahead of its window; one the reader performed is a close to report.
    if (nativeDismissing.current) {
      endNativeDismissal();
      return;
    }

    if (dismissible) close();
  }, [close, dismissible, endNativeDismissal]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        /*
         * Requires travel before activating — this detector wraps the whole
         * sheet (close button included), and an unqualified Pan would cancel
         * a tap mid-press on a few pixels of drift.
         */
        .activeOffsetY([-12, 12])
        // Without this, this gesture and a scrolling body's own gesture
        // compete outright instead of letting the rule below decide who
        // gets a given drag.
        .simultaneousWithExternalGesture(scrollGesture)
        .onChange((event) => {
          // List gets the drag until scrolled to top, then the sheet takes
          // over (and a part-way-dragged sheet keeps following the finger).
          // Skipped under dragHandleOnly, where pan never overlaps the
          // scrollable body — checking anyway broke grabber drags whenever
          // the form underneath had been scrolled at all.
          if (
            !dragHandleOnly &&
            hasScrollable.value &&
            scrollOffset.value > 0 &&
            translateY.value <= 0
          ) {
            return;
          }
          // Rubber-band when dragging upward, follow the finger downward.
          const next = translateY.value + event.changeY;
          translateY.value = next > 0 ? next : next / 3;
        })
        .onEnd((event) => {
          // Multi-detent: land off release position + a small direction-aware
          // flick nudge (see FLICK_VELOCITY/FLICK_NUDGE), not the single-detent
          // branch's more aggressive extrapolation.
          if (detentTargets && detentTargets.length > 1) {
            const nudge =
              Math.abs(event.velocityY) > FLICK_VELOCITY
                ? Math.sign(event.velocityY) * FLICK_NUDGE
                : 0;
            const biased = translateY.value + nudge;

            // Past the shortest detent (largest resting Y) — so dragging
            // down out of a taller detent can still land on a shorter one.
            const dismissTarget = Math.max(...detentTargets) + DISMISS_DISTANCE;

            let landing = detentTargets[0];
            let landingDistance = Math.abs(biased - detentTargets[0]);
            for (let i = 1; i < detentTargets.length; i++) {
              const distance = Math.abs(biased - detentTargets[i]);
              if (distance < landingDistance) {
                landing = detentTargets[i];
                landingDistance = distance;
              }
            }
            const dismissDistance = Math.abs(biased - dismissTarget);

            if (dismissDistance < landingDistance) {
              translateY.value = withSpring(
                screenHeight,
                { ...EXIT_SPRING, velocity: event.velocityY },
                (finished) => {
                  if (finished) runOnJS(close)();
                },
              );
            } else {
              translateY.value = withSpring(landing, {
                ...SPRING,
                velocity: event.velocityY,
              });
              // It caught rather than went. Fired here, at the moment the
              // sheet commits to staying, not when it finishes arriving.
              runOnJS(impactKnock)();
            }
            return;
          }

          // Single detent: velocity is handed to the spring rather than just
          // consulted, so the release blends into the animation instead of
          // cutting to a flat timing.
          const projected = translateY.value + project(event.velocityY);
          if (
            projected > DISMISS_DISTANCE ||
            event.velocityY > DISMISS_VELOCITY
          ) {
            translateY.value = withSpring(
              screenHeight,
              { ...EXIT_SPRING, velocity: event.velocityY },
              (finished) => {
                if (finished) runOnJS(close)();
              },
            );
          } else {
            translateY.value = withSpring(0, {
              ...SPRING,
              velocity: event.velocityY,
            });
            // It caught rather than went. Fired here, at the moment the sheet
            // commits to staying, not when it finishes arriving.
            runOnJS(impactKnock)();
          }
        }),
    // Rebuilt only when one of these changes. Built inline it would be a new
    // gesture on every render — and the sheet re-renders while it is being
    // used, each time re-attaching the handler and dropping the live touch.
    [
      close,
      screenHeight,
      translateY,
      scrollGesture,
      scrollOffset,
      hasScrollable,
      detentTargets,
      dragHandleOnly,
    ],
  );

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateY.value,
      [0, screenHeight],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  const surface = useMemo(
    () => ({ scrollGesture, scrollOffset, hasScrollable }),
    [scrollGesture, scrollOffset, hasScrollable],
  );

  if (nativeSheet) {
    const {
      Host,
      BottomSheet: NativeBottomSheet,
      RNHostView,
    } = nativeSheet.nativeUI;
    // Root `snapPoints` (finer control) wins over `size` (shorthand mapped to
    // the platform's own detents).
    const snapPoints =
      nativeSheet.snapPoints ?? (size === "auto" ? undefined : [size]);
    // An unresolved token is dropped rather than passed on — a sheet painted
    // some fallback default is further from the material than leaving it alone.
    const requested = nativeSheet.background;
    const surface =
      requested === true
        ? typeof popoverSurface === "string"
          ? popoverSurface
          : undefined
        : typeof requested === "string"
          ? requested
          : undefined;
    const modifiers = surface ? nativeSheetSurface(surface) : undefined;
    // Platform owns presentation, so this stays mounted and toggles
    // isPresented rather than unmounting. RNHostView is required — the
    // native sheet can't measure RN views directly without it.
    return (
      <NativeHost
        host={Host}
        matchContents
        ignoreSafeArea="keyboard"
        style={{ position: "absolute" }}
      >
        <NativeBottomSheet
          isPresented={nativePresented}
          onDismiss={onNativeDismiss}
          snapPoints={snapPoints}
          modifiers={modifiers}
        >
          <RNHostView matchContents>
            <BottomSheetContext.Provider value={context}>
              <View
                {...props}
                className={cn(
                  // The platform draws the container, but it hands us a bare
                  // box — padding and safe-area are still ours. The top
                  // padding has to clear the platform's grabber, which sits
                  // inside the sheet rather than above the content.
                  "justify-start gap-2 px-2 pb-2 pt-5",
                  className,
                )}
                style={{
                  // An explicit width, not `w-full`. Inside the native host
                  // there is no parent width for a percentage to resolve
                  // against, so `100%` measures against nothing and the
                  // content lays out wider than the sheet it sits in.
                  width: screenWidth,
                  minHeight: bottomSheetDetentHeight(snapPoints, screenHeight),
                  paddingBottom: Math.max(insets.bottom, 16),
                }}
              >
                {textChildren(children)}
              </View>
            </BottomSheetContext.Provider>
          </RNHostView>
        </NativeBottomSheet>
      </NativeHost>
    );
  }

  // `presented`, not `open`: the sheet stays in the tree until its own exit
  // animation has finished putting it away.
  if (!presented) return null;

  return (
    <ModalPortal>
      {/* Portal content mounts under PortalHost, outside this provider's
          subtree — re-provide the context so nested consumers keep working. */}
      <BottomSheetContext.Provider value={context}>
        <View className="absolute inset-0 justify-end">
          {/* Derived from translateY so the backdrop tracks the sheet's own
            position instead of fading on a separate timeline. */}
          <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
            {/* Scrim draws the backdrop and its own fade; the Pressable over it
              is what closes the sheet, since the scrim takes no touches. */}
            <Scrim blur={blur} />
            <Pressable
              accessibilityLabel="Close sheet"
              className="flex-1"
              onPress={dismissible ? close : undefined}
            />
          </Animated.View>
          {(() => {
            // dragHandleOnly always shows a handle (it's the only way to
            // drag then); the extra vertical padding grows the actual touch
            // target beyond the thin visible bar.
            const grabber =
              showGrabber || dragHandleOnly ? (
                <View
                  className={cn(
                    "self-center h-12 w-44 flex flex-row justify-center items-center -mb-5",
                  )}
                >
                  <View className="h-1 w-10 rounded-full bg-muted-foreground/30 -mt-8" />
                </View>
              ) : null;

            const sheet = (
              <Animated.View
                // Same spring the drag settles with. Reduced motion drops the
                // slide but keeps the scrim's fade for legibility.
                entering={reducedMotion ? FadeIn.duration(150) : undefined}
                accessibilityViewIsModal
                className={sheetVariants({ detached, className })}
                {...props}
                // After the spread, and with the caller's own style folded in
                // rather than replacing the array: spread last, a caller passing
                // `style` for a height would silently drop the drag transform and
                // the safe-area padding with it.
                style={[
                  sheetStyle,
                  // A detached sheet's own bottom margin already clears the home
                  // indicator, so it takes plain padding rather than stacking the
                  // inset on top of the gap.
                  {
                    paddingBottom: detached ? 16 : Math.max(insets.bottom, 16),
                  },
                  sizedHeight === undefined ? null : { height: sizedHeight },
                  props.style,
                ]}
              >
                <Glass
                  disabled
                  hideBorder
                  blurIntensity={80}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  pointerEvents="none"
                  radius={detached ? sheetRadius : { top: sheetRadius }}
                  fallbackClassName="border border-border bg-popover shadow-lg"
                  style={StyleSheet.absoluteFill}
                />
                <SheetSurfaceContext.Provider value={surface}>
                  {dragHandleOnly ? (
                    <GestureDetector gesture={pan}>{grabber}</GestureDetector>
                  ) : (
                    grabber
                  )}
                  {textChildren(children)}
                  {/* Drawn last (after children): React Native gives touch
                   priority to later siblings, so drawn earlier this got
                   covered by any full-width child reaching the top-right
                   corner (e.g. a wide title). */}
                  {showClose ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Close"
                      onPress={close}
                      hitSlop={8}
                      className="absolute inset-e-4 top-3 z-10 h-8 w-8 items-center justify-center rounded-full bg-muted active:opacity-70"
                    >
                      <XIcon
                        size={16}
                        color={
                          typeof closeTint === "string" ? closeTint : undefined
                        }
                      />
                    </Pressable>
                  ) : null}
                </SheetSurfaceContext.Provider>
              </Animated.View>
            );

            return dragHandleOnly ? (
              sheet
            ) : (
              <GestureDetector gesture={pan}>{sheet}</GestureDetector>
            );
          })()}
        </View>
      </BottomSheetContext.Provider>
    </ModalPortal>
  );
}

export interface BottomSheetHeaderProps extends ViewProps {
  className?: string;
  /** Heading for the sheet. Strings are wrapped; anything else is drawn as given. */
  title?: ReactNode;
  /** A line under the title, for what the sheet is asking. */
  description?: ReactNode;
  children?: ReactNode;
}

// Fixed heading above the body: end padding clears the absolutely-positioned
// close button, and living outside Body keeps it pinned while content scrolls.
function BottomSheetHeader({
  className,
  title,
  description,
  children,
  ...props
}: BottomSheetHeaderProps) {
  return (
    <View className={cn("gap-1 pb-1", className)} {...props}>
      {textChildren(title, (text) => (
        <Text size="lg" weight="semibold">
          {text}
        </Text>
      ))}
      {textChildren(description, (text) => (
        <Text size="sm" muted>
          {text}
        </Text>
      ))}
      {textChildren(children)}
    </View>
  );
}
BottomSheetHeader.displayName = "BottomSheet.Header";

export interface BottomSheetBodyProps extends Omit<
  ComponentProps<typeof Animated.ScrollView>,
  "ref"
> {
  className?: string;
  children?: ReactNode;
}

// Reports its scroll position so the sheet's drag can hold off until the
// list runs out — a plain ScrollView here would fight the drag over every swipe.
const BottomSheetBody = forwardRef<
  ComponentRef<typeof Animated.ScrollView>,
  BottomSheetBodyProps
>(function BottomSheetBody({ className, children, onScroll, ...props }, ref) {
  const surface = useContext(SheetSurfaceContext);

  useEffect(() => {
    if (!surface) return;
    surface.hasScrollable.value = true;
    return () => {
      surface.hasScrollable.value = false;
      surface.scrollOffset.value = 0;
    };
  }, [surface]);

  // Pulled out before the worklet closes over it — closing over `surface`
  // directly would try to copy the (non-copyable) gesture to the UI thread.
  const scrollOffset = surface?.scrollOffset;

  const handler = useAnimatedScrollHandler((event) => {
    if (scrollOffset) scrollOffset.value = event.contentOffset.y;
  });

  // Composed, not replaced — a caller's onScroll silently overwriting this
  // one used to drop the position report the drag arrangement depends on.
  const composed = useComposedEventHandler([
    handler,
    (onScroll as typeof handler | undefined) ?? null,
  ]);

  const body = (
    <Animated.ScrollView
      ref={ref}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      className={cn("flex-1", className)}
      {...props}
      onScroll={composed}
    >
      {textChildren(children)}
    </Animated.ScrollView>
  );

  // Without the detector, scroll and drag are strangers and whichever
  // activates first takes the touch outright.
  if (!surface) return body;
  return (
    <GestureDetector gesture={surface.scrollGesture}>{body}</GestureDetector>
  );
});
BottomSheetBody.displayName = "BottomSheet.Body";

export interface BottomSheetFooterProps extends ViewProps {
  className?: string;
  children?: ReactNode;
}

/**
 * A row pinned below the body, for whatever the sheet is asking to be decided.
 * Outside `Body` so it stays reachable however far the content scrolls — an
 * action that has to be scrolled to is one people do not find.
 */
function BottomSheetFooter({
  className,
  children,
  ...props
}: BottomSheetFooterProps) {
  return (
    <View className={cn("gap-2 pt-3", className)} {...props}>
      {textChildren(children)}
    </View>
  );
}
BottomSheetFooter.displayName = "BottomSheet.Footer";

export const BottomSheet = Object.assign(BottomSheetRoot, {
  Trigger: BottomSheetTrigger,
  Content: BottomSheetContent,
  Header: BottomSheetHeader,
  Body: BottomSheetBody,
  Footer: BottomSheetFooter,
});
