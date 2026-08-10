import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { useThemeColor, type ColorToken } from "@/hooks/use-theme-color";
import { usePlatform } from "@/hooks/use-platform";
import { cn } from "@/lib/utils";
import { entering, exiting } from "@/components/ui/animate";
import Animated from "react-native-reanimated";
import type { ToastAction, ToastCardProps, ToastVariant } from "./types";

export const CARD_MAX_WIDTH = 370;
const SQUIRCLE_SIZE = 40;
const SQUIRCLE_RADIUS = 10;
// Matches components/ui/linear-tab's own FLICK_VELOCITY — same proven
// idea reused here: gate on release *velocity*, not live drag distance.
// sonner-native's own swipe-to-dismiss gesture
// (node_modules/sonner-native/src/gestures.tsx) reacts to *distance*
// (a bare 16px translate threshold, no dead zone), which is what makes it
// misfire on an ordinary tap's incidental jitter. A velocity-gated,
// onEnd-only gesture (never touching anything in onChange, so it never
// visually moves the card) doesn't have that problem — a stationary tap
// has ~0 velocity regardless of how many stray pixels it drifts.
const REVEAL_SWIPE_VELOCITY = 500;
// Matches sonner-native's own toastDefaultValues.duration
// (node_modules/sonner-native/src/constants.ts) — used as the fallback
// when a content toast's caller doesn't specify their own duration.
const CONTENT_AUTO_DISMISS_MS = 4000;

const VARIANT_ICON: Partial<
  Record<
    ToastVariant,
    { name: string; token: ColorToken; softToken: ColorToken }
  >
> = {
  success: {
    name: "checkmark.circle.fill",
    token: "success",
    softToken: "success-soft",
  },
  error: {
    name: "xmark.circle.fill",
    token: "danger",
    softToken: "danger-soft",
  },
  warning: {
    name: "exclamationmark.triangle.fill",
    token: "warning",
    softToken: "warning-soft",
  },
  info: { name: "info.circle.fill", token: "info", softToken: "info-soft" },
};

/** Combines `actions`, the singular sonner-shaped `action`, and `cancel`
 * into one list — kept in ToastOptions as separate fields purely for
 * zero-diff compatibility with the one existing call site
 * (store/patients-store.ts) using the singular `action` shape. */
function normalizeActions(props: ToastCardProps): ToastAction[] {
  const list: ToastAction[] = [...(props.actions ?? [])];
  if (props.action) list.push(props.action);
  if (props.cancel) list.push(props.cancel);
  return list;
}

export interface ToastCardContentProps extends ToastCardProps {
  /** Fired whenever the content expand/collapse state changes — wired by
   * toast-card.web.tsx/.tsx (native) to re-invoke the underlying library's
   * own `toast.custom(...)` for this same id with `dismissible` toggled:
   * off while expanded (so a user actively reading expanded content can't
   * accidentally swipe/close it away), restored to the caller's own value
   * once collapsed. See toast-shared.ts's `render` for why this has to be
   * dynamic (live-togglable) rather than decided once upfront, unlike
   * `duration`. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Dismisses this toast — wired the same way as onExpandedChange, via
   * the underlying library's own `toast.dismiss(id)`. Fired after any
   * ActionGrid button press (the actions shown alongside expanded
   * content, or any 2+-action toast) — once the user has acted on a
   * notification, it should go away, matching the same convention the
   * whole-card-pressable/single-inline-action paths already follow
   * implicitly (the caller's own onClick is free to dismiss itself there;
   * ActionGrid does it unconditionally instead since it's always a
   * "final decision" control). */
  onRequestDismiss?: () => void;
}

/**
 * The platform-independent card body — squircle leading visual, header,
 * right-side action/"Show More" slot, and the expand region. Platform
 * differences (web's hover close button; native's lack of one, since it
 * gets swipe-to-dismiss for free) live in toast-card.web.tsx/.native.tsx,
 * which both wrap this component rather than duplicate it.
 */
export function ToastCardContent(props: ToastCardContentProps) {
  const {
    variant,
    title,
    description,
    showIcon = true,
    image,
    icon,
    date,
    content,
    progress,
    onExpandedChange,
    onRequestDismiss,
  } = props;
  const [expanded, setExpanded] = useState(false);
  const [createdAt] = useState(() => new Date());
  const { isAndroid, isNative } = usePlatform();

  const fgColor = useThemeColor("foreground");
  const mutedColor = useThemeColor("muted-foreground");

  const actions = normalizeActions(props);
  const hasContent = !!content;
  const singleAction = !hasContent && actions.length === 1 ? actions[0] : null;
  const wholeCardPressable = singleAction?.showButton === false;
  const showBottomSegment = hasContent ? expanded : actions.length >= 2;

  function toggleExpanded() {
    setExpanded((e) => {
      const next = !e;
      onExpandedChange?.(next);
      return next;
    });
  }

  function openFromSwipe() {
    if (!expanded) toggleExpanded();
  }

  // Native only, and only when there's actually content to reveal — swipe
  // *down* opens (never closes, so this never competes with the Toaster's
  // own swipe-*up*-to-dismiss direction — see toaster.tsx). Collapsing
  // stays exclusively a "Show Less" tap; this is purely an additional way
  // in, not a replacement for the button.
  const revealGesture = Gesture.Pan().onEnd((event) => {
    if (event.velocityY > REVEAL_SWIPE_VELOCITY) {
      scheduleOnRN(openFromSwipe);
    }
  });

  // Content toasts drive their own auto-dismiss instead of the
  // library's — the library's own duration is forced to Infinity for
  // these (see toast.tsx/.web.tsx), since its timer can't be paused once
  // it starts. This timer can: it's armed once on mount, cancelled for
  // good the *first* time the user actually expands the content (tracked
  // via a ref so re-collapsing afterward doesn't re-arm it — once you've
  // shown intent to read it, it shouldn't vanish on you), and otherwise
  // fires `onRequestDismiss` after `duration` (or a sensible default if
  // the caller didn't specify one).
  const hasOpenedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hasContent) return;
    if (expanded) {
      hasOpenedRef.current = true;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    if (hasOpenedRef.current || timerRef.current) return;
    const ms =
      typeof props.duration === "number" && Number.isFinite(props.duration)
        ? props.duration
        : CONTENT_AUTO_DISMISS_MS;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onRequestDismiss?.();
    }, ms);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasContent, expanded]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const cardInner = (
    <>
      <View className="flex-row items-center gap-2.5 p-3">
        <LeadingVisual
          variant={variant}
          image={image}
          icon={icon}
          showIcon={showIcon}
          progress={progress}
        />
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="flex-1 text-sm font-semibold"
              style={{ color: fgColor }}
              numberOfLines={2}
              selectable
            >
              {title}
            </Text>
            {date ? (
              <Text className="text-xs" style={{ color: mutedColor }}>
                {createdAt.toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </Text>
            ) : null}
          </View>
          {description ? (
            <Text
              className="text-xs"
              style={{ color: mutedColor }}
              numberOfLines={3}
              selectable
            >
              {description}
            </Text>
          ) : null}
        </View>
        {hasContent ? (
          <View className="flex-row items-center" style={{ gap: 6 }}>
            <ShowMoreToggle expanded={expanded} onToggle={toggleExpanded} />
            {/* Content toasts default to non-dismissible on native (see
             * toast.tsx's own doc comment — swipe can't safely coexist
             * with the reveal gesture there) and web's own close button is
             * hover-only, easy to miss on a toast meant to stay put — an
             * always-visible dismiss button is the one dependable way out
             * on both platforms, independent of variant/showButton rules. */}
            <DismissButton onPress={onRequestDismiss} />
          </View>
        ) : singleAction && !wholeCardPressable ? (
          <InlineActionButton action={singleAction} />
        ) : null}
      </View>
      {hasContent && expanded ? (
        <Animated.View
          entering={entering.fadeIn}
          exiting={exiting.fadeOut}
          className="px-3 pb-3"
        >
          {content!(true)}
        </Animated.View>
      ) : null}
    </>
  );

  return (
    <View
      // alignSelf: "center" (not just maxWidth) is what actually centers
      // this card — sonner-native's own ToastSwipeHandler wraps every
      // toast (including a custom one) in a `width: "100%"` Animated.View
      // with no `alignItems: "center"` of its own
      // (node_modules/sonner-native/src/gestures.tsx), so the default
      // cross-axis alignment is flex-start: without this, a
      // narrower-than-100%-parent child like this card (capped by
      // maxWidth below) still docks to the left edge of that full-width
      // row instead of centering in it — this was visible as the card
      // rendering top-left on native despite the Toaster's own
      // position="top-center".
      style={{ maxWidth: CARD_MAX_WIDTH, width: "100%", alignSelf: "center" }}
    >
      <CardSwipeWrapper enabled={isNative && hasContent} gesture={revealGesture}>
        <View
          className="overflow-hidden rounded-3xl border border-border border-continuous"
          style={{ borderCurve: "continuous" }}
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            activate={!isAndroid}
            className="bg-card"
            glassEffect="regular"
            opacity={1}
          />
          {wholeCardPressable ? (
            <HapticPressable
              onPress={singleAction!.onClick}
              accessibilityRole="button"
              accessibilityLabel={title}
            >
              {cardInner}
            </HapticPressable>
          ) : (
            cardInner
          )}
        </View>
      </CardSwipeWrapper>
      {showBottomSegment ? (
        <Animated.View
          entering={entering.fadeIn}
          exiting={exiting.fadeOut}
          className="mt-2"
        >
          <ActionGrid actions={actions} onRequestDismiss={onRequestDismiss} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Only mounts a GestureDetector when actually needed (native + content
 * present) — no reason to pull react-native-gesture-handler into the tree
 * for every toast on web or for a toast with nothing to reveal. */
function CardSwipeWrapper({
  enabled,
  gesture,
  children,
}: {
  enabled: boolean;
  gesture: ReturnType<typeof Gesture.Pan>;
  children: React.ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

function LeadingVisual({
  variant,
  image,
  icon,
  showIcon,
  progress,
}: Pick<
  ToastCardProps,
  "variant" | "image" | "icon" | "showIcon" | "progress"
>) {
  if (variant === "progress" && progress) {
    return <ProgressVisual progress={progress} />;
  }

  if (variant === "loading") {
    return (
      <View
        className="items-center justify-center bg-muted"
        style={{
          width: SQUIRCLE_SIZE,
          height: SQUIRCLE_SIZE,
          borderRadius: SQUIRCLE_RADIUS,
          borderCurve: "continuous",
        }}
      >
        <ActivityIndicator />
      </View>
    );
  }

  if (image) {
    if (image.url || image.name) {
      const [given, ...rest] = (image.name ?? "").split(" ");
      return (
        <Avatar
          given={given}
          family={rest.join(" ")}
          photoUrl={image.url}
          size={SQUIRCLE_SIZE}
          borderRadius={SQUIRCLE_RADIUS}
        />
      );
    }
    if (image.icon) {
      return (
        <SquircleIcon
          name={image.icon}
          token="neutral"
          softToken="neutral-soft"
        />
      );
    }
  }

  const variantIcon = icon
    ? {
        name: icon,
        token: "neutral" as ColorToken,
        softToken: "neutral-soft" as ColorToken,
      }
    : VARIANT_ICON[variant];
  if (!showIcon || !variantIcon) return null;
  return (
    <SquircleIcon
      name={variantIcon.name}
      token={variantIcon.token}
      softToken={variantIcon.softToken}
    />
  );
}

function SquircleIcon({
  name,
  token,
  softToken,
}: {
  name: string;
  token: ColorToken;
  softToken: ColorToken;
}) {
  const iconColor = useThemeColor(token);
  const bgColor = useThemeColor(softToken);
  return (
    <View
      className="items-center justify-center"
      style={{
        width: SQUIRCLE_SIZE,
        height: SQUIRCLE_SIZE,
        borderRadius: SQUIRCLE_RADIUS,
        borderCurve: "continuous",
        backgroundColor: bgColor,
      }}
    >
      <IconSymbol name={name as any} size={18} color={iconColor} />
    </View>
  );
}

function ShowMoreToggle({
  expanded,
  onToggle,
}: {
  expanded: boolean;
  onToggle: () => void;
}) {
  const color = useThemeColor("primary");
  return (
    <HapticPressable
      onPress={onToggle}
      className="items-center justify-center self-center"
      accessibilityRole="button"
      accessibilityLabel={expanded ? "Show less" : "Show more"}
    >
      <Text className="text-xs font-medium" style={{ color }}>
        {expanded ? "Show Less" : "Show More"}
      </Text>
    </HapticPressable>
  );
}

function DismissButton({ onPress }: { onPress?: () => void }) {
  const color = useThemeColor("muted-foreground");
  if (!onPress) return null;
  return (
    <HapticPressable
      onPress={onPress}
      className="h-6 w-6 items-center justify-center rounded-full bg-secondary"
      accessibilityRole="button"
      accessibilityLabel="Dismiss"
    >
      <IconSymbol name={"xmark" as any} size={12} color={color} />
    </HapticPressable>
  );
}

function InlineActionButton({ action }: { action: ToastAction }) {
  const fgColor = useThemeColor("secondary-foreground");
  return (
    <HapticPressable
      onPress={action.onClick}
      className="items-center justify-center self-center rounded-full bg-secondary px-2.5 py-1"
      accessibilityRole="button"
      accessibilityLabel={action.label}
    >
      <Text
        className="text-xs font-semibold"
        style={{ color: fgColor }}
        numberOfLines={1}
      >
        {action.label}
      </Text>
    </HapticPressable>
  );
}

function ActionGrid({
  actions,
  onRequestDismiss,
}: {
  actions: ToastAction[];
  onRequestDismiss?: () => void;
}) {
  const fgColor = useThemeColor("secondary-foreground");
  const { isAndroid } = usePlatform();
  const stacked = actions.length > 2;

  return (
    <View
      className="overflow-hidden rounded-2xl border border-border border-continuous"
      style={{ borderCurve: "continuous" }}
    >
      <AdaptiveView
        style={StyleSheet.absoluteFillObject}
        blurIntensity={80}
        activate={!isAndroid}
        className="bg-card"
        glassEffect="regular"
        opacity={1}
      />
      <View className={cn("gap-2 p-2", stacked ? "flex-col" : "flex-row")}>
        {actions.map((action, i) => (
          <HapticPressable
            key={i}
            onPress={() => {
              action.onClick();
              onRequestDismiss?.();
            }}
            className={cn(
              "items-center justify-center rounded-xl bg-secondary py-2.5",
              stacked ? "w-full" : "flex-1",
            )}
            accessibilityRole="button"
            accessibilityLabel={action.label}
          >
            <Text
              className="text-xs font-semibold"
              style={{ color: fgColor }}
              numberOfLines={1}
            >
              {action.label}
            </Text>
          </HapticPressable>
        ))}
      </View>
    </View>
  );
}

/**
 * The ring only ever holds the pause/resume toggle at its center — a
 * second button crammed in alongside it made the (now 40px) ring look
 * cramped. The cancel button that appears once paused is a *sibling* of
 * the ring instead, animating in beside it rather than inside it.
 */
function ProgressVisual({
  progress,
}: {
  progress: NonNullable<ToastCardProps["progress"]>;
}) {
  const [paused, setPaused] = useState(false);
  const fgColor = useThemeColor("foreground");

  function togglePause() {
    setPaused((p) => {
      const next = !p;
      if (next) progress.onPromisePaused?.();
      else progress.onPromiseResumed?.();
      return next;
    });
  }

  return (
    <View className="flex-row items-center" style={{ gap: 6 }}>
      <Progress
        shape="circular"
        value={progress.value}
        size={SQUIRCLE_SIZE}
        strokeWidth={3}
      >
        <HapticPressable
          onPress={togglePause}
          className="h-5 w-5 items-center justify-center rounded-full bg-secondary"
          accessibilityRole="button"
          accessibilityLabel={paused ? "Resume" : "Pause"}
        >
          <IconSymbol
            name={(paused ? "play.fill" : "pause.fill") as any}
            size={10}
            color={fgColor}
          />
        </HapticPressable>
      </Progress>
      {paused ? (
        <Animated.View entering={entering.popIn}>
          <HapticPressable
            onPress={progress.onPromiseCancelled}
            className="h-6 w-6 items-center justify-center rounded-full bg-secondary"
            accessibilityRole="button"
            accessibilityLabel="Cancel"
          >
            <IconSymbol name={"xmark" as any} size={12} color={fgColor} />
          </HapticPressable>
        </Animated.View>
      ) : null}
    </View>
  );
}
