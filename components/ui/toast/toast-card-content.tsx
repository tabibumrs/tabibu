import React, { useEffect, useRef, useState } from "react";
import { View, Text, ActivityIndicator, Dimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { Glass } from "@/components/ui/glass";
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
// Gated on release velocity, not live drag distance — sonner-native's own
// swipe-to-dismiss gesture reacts to a bare 16px translate with no dead
// zone, which misfires on an ordinary tap's jitter; velocity stays ~0 for a
// stationary tap regardless of stray pixels.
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
  // The leading slot's default for a progress toast with no `image`/`icon`
  // of its own — an upload is the one thing this variant actually exists
  // for today (see toast.progress's doc comment), so it's the more useful
  // default than leaving the slot empty the way `progress` used to.
  progress: {
    name: "arrow.up.circle.fill",
    token: "neutral",
    softToken: "neutral-soft",
  },
};

/** Combines `actions`, the singular sonner-shaped `action`, and `cancel`
 * into one list — kept separate in ToastOptions only for zero-diff
 * compatibility with the one existing caller using `action`. */
function normalizeActions(props: ToastCardProps): ToastAction[] {
  const list: ToastAction[] = [...(props.actions ?? [])];
  if (props.action) list.push(props.action);
  if (props.cancel) list.push(props.cancel);
  return list;
}

export interface ToastCardContentProps extends ToastCardProps {
  /** Fired on expand/collapse — wired by toast-card.web.tsx/.tsx to
   * re-invoke the library's `toast.custom(...)` with `dismissible` toggled
   * off while expanded, so a user reading expanded content can't
   * accidentally swipe it away. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Dismisses this toast via the library's `toast.dismiss(id)`. Fired
   * unconditionally after any ActionGrid button press, since that grid is
   * always a "final decision" control. */
  onRequestDismiss?: () => void;
}

/** The platform-independent card body — leading visual, header,
 * action/"Show More" slot, and expand region. Platform differences (web's
 * hover close button; native's swipe-to-dismiss) live in
 * toast-card.web.tsx/.native.tsx, which wrap this rather than duplicate it. */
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
  const { isNative } = usePlatform();

  const fgColor = useThemeColor("foreground");
  const mutedColor = useThemeColor("muted-foreground");

  const actions = normalizeActions(props);
  const hasContent = !!content;
  const singleAction = !hasContent && actions.length === 1 ? actions[0] : null;
  const wholeCardPressable = singleAction?.showButton === false;
  const showBottomSegment = hasContent ? expanded : actions.length >= 2;
  const { width } = Dimensions.get("screen");
  const cardWidth = Math.min(width * 0.92, CARD_MAX_WIDTH);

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

  // Native only, when there's content to reveal. Swipe down opens only
  // (never closes, so it never competes with the Toaster's swipe-up-to-
  // dismiss); collapsing stays a "Show Less" tap only.
  const revealGesture = Gesture.Pan().onEnd((event) => {
    if (event.velocityY > REVEAL_SWIPE_VELOCITY) {
      scheduleOnRN(openFromSwipe);
    }
  });

  // Content toasts drive their own auto-dismiss (the library's is forced
  // to Infinity — see toast.tsx/.web.tsx — since its timer can't be
  // paused once started). Armed once on mount, cancelled for good the
  // first time the user expands (via ref, so re-collapsing doesn't re-arm
  // it), otherwise fires `onRequestDismiss` after `duration`.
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
        {variant === "progress" && progress ? (
          <ProgressVisual progress={progress} />
        ) : hasContent ? (
          <View className="flex-row items-center" style={{ gap: 6 }}>
            <ShowMoreToggle expanded={expanded} onToggle={toggleExpanded} />
            {/* Content toasts default non-dismissible on native and web's
             * close button is hover-only — an always-visible dismiss
             * button is the one dependable way out on both platforms. */}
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
    <View style={{ width: cardWidth, alignSelf: "center" }}>
      <CardSwipeWrapper
        enabled={isNative && hasContent}
        gesture={revealGesture}
      >
        <Glass
          interactive
          radius={24}
          fallbackClassName="bg-card border border-border"
          className="w-full"
          style={{ borderCurve: "continuous" }}
        >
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
        </Glass>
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

/** Only mounts a GestureDetector when needed (native + content present) —
 * no reason to pull gesture-handler into the tree otherwise. */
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
}: Pick<ToastCardProps, "variant" | "image" | "icon" | "showIcon">) {
  // The progress ring itself now renders in the trailing slot (see
  // ToastCardContent) — a progress toast's leading slot goes through the
  // same image/icon resolution as every other variant below, falling back
  // to VARIANT_ICON's "progress" entry (an upload glyph) when neither was
  // given.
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
          dimensions={SQUIRCLE_SIZE}
          size="md"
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
  const stacked = actions.length > 2;

  return (
    <Glass
      interactive
      radius={16}
      fallbackClassName="bg-card border border-border"
      className="rounded-2xl"
      style={{ borderCurve: "continuous" }}
    >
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
    </Glass>
  );
}

/** The ring holds only the pause/resume toggle; the cancel button that
 * appears once paused is a sibling animating in beside it, not crammed
 * inside. */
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
    </View>
  );
}
