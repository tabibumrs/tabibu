/**
 * Textarea — a field for text that runs to several lines. Shares Input's
 * 150ms border-colour crossfade on focus.
 *
 * Height comes from `rows`, not a class, so it composes with `size` — three
 * rows of 14px text and three rows of 16px text are different heights, both
 * still three rows. `autoGrow` lets the field follow content up to `maxRows`,
 * then scrolls, so a composer starts small and stops before eating the screen.
 *
 * ```tsx
 * <Textarea autoGrow rows={2} maxRows={8} showCount maxLength={280} />
 * ```
 *
 * For a single line, reach for `Input`.
 */
import { forwardRef, useCallback, useEffect, useMemo, useState } from "react";
import {
  TextInput,
  View,
  type NativeSyntheticEvent,
  type TextInputContentSizeChangeEventData,
  type TextInputProps,
} from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { tv, type VariantProps } from "tailwind-variants";
import { useCSSVariable } from "uniwind";
import type { KeyboardAvoidanceMode } from "@/hooks/use-keyboard-avoidance";
import { KeyboardAvoider } from "@/components/ui/keyboard-avoider";
import { Text } from "@/components/ui/text";
import { Label } from "@/components/ui/label";
import { textareaIsDisabled } from "@/components/ui/textarea-disabled";

/** Long enough to read as a transition, short enough not to lag a fast tab. */
const FOCUS_DURATION = 150;

/**
 * Type size and leading per `size`. Kept as numbers (not just classes) since
 * `rows` only becomes a height once the line height is known — this is what
 * lets `rows` and `size` compose.
 */
const METRICS = {
  sm: { fontSize: 14, lineHeight: 20, padding: 10 },
  md: { fontSize: 16, lineHeight: 22, padding: 12 },
  lg: { fontSize: 16, lineHeight: 24, padding: 14 },
} as const;

const textareaVariants = tv({
  slots: {
    container: "w-full gap-1.5",
    // No height here — computed from `rows` and applied as a style.
    // `font-normal` so an app's --font-normal token reaches a TextInput,
    // which inherits nothing from the Text primitive.
    field: "w-full rounded-2xl border font-normal text-foreground",
    footer: "w-full flex-row items-start justify-between gap-3",
    description: "text-sm text-muted-foreground",
    error: "text-sm text-destructive",
    count: "shrink-0 text-sm tabular-nums text-muted-foreground",
  },
  variants: {
    variant: {
      // The border colour is animated, so it is deliberately not set here —
      // only the background belongs to the class.
      outline: { field: "bg-background" },
      filled: { field: "bg-muted" },
    },
    size: {
      sm: { field: "px-3 text-[14px]" },
      md: { field: "px-3.5 text-[16px]" },
      lg: { field: "px-4 text-[16px]" },
    },
    disabled: {
      true: { field: "opacity-[0.64]" },
    },
    /** Past the limit the counter is the error, so it is tinted like one. */
    over: {
      true: { count: "text-destructive" },
    },
  },
  defaultVariants: {
    variant: "outline",
    size: "md",
  },
});

type TextareaVariantProps = VariantProps<typeof textareaVariants>;

export interface TextareaProps
  extends
    Omit<TextInputProps, "multiline" | "numberOfLines">,
    Omit<TextareaVariantProps, "disabled" | "over"> {
  className?: string;
  containerClassName?: string;
  label?: string;
  description?: string;
  /** Error message. When set, the field renders in its invalid state. */
  errorMessage?: string;
  /** Marks the field required — an asterisk on the label, and the a11y state. */
  isRequired?: boolean;
  disabled?: boolean;
  /** How many lines of text the field is tall before it scrolls or grows. */
  rows?: number;
  /**
   * Grow with the text, one line at a time, up to `maxRows` — after which the
   * field holds its height and scrolls instead. Without it the field stays at
   * `rows` and scrolls from the first line past it.
   */
  autoGrow?: boolean;
  /** The tallest `autoGrow` will go. Ignored without it. */
  maxRows?: number;
  /**
   * Show how much of `maxLength` is used, under the field. Needs `maxLength`;
   * a counter with no limit to count towards says nothing.
   */
  showCount?: boolean;
  /**
   * Keep the field clear of the software keyboard, moving by exactly the
   * overlap (re-read every frame while focused). Install
   * `react-native-keyboard-controller` for this to behave on Android. Do not
   * toggle at runtime — it swaps the container component and drops focus.
   */
  avoidKeyboard?: boolean;
  /**
   * How the field gets clear. `lift` moves it up by its overlap and follows
   * the scroll — right for a field in the flow of a page. `dock` makes it
   * travel with the keyboard, for a composer already pinned near the bottom
   * edge; pair it with `keyboardBottomInset`.
   */
  keyboardMode?: KeyboardAvoidanceMode;
  /** Gap kept between the field and the keyboard. `keyboardMode="lift"` only. */
  keyboardOffset?: number;
  /**
   * How far above the bottom edge the field already sits — usually the safe
   * area inset. `keyboardMode="dock"` only.
   */
  keyboardBottomInset?: number;
}

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

export const Textarea = forwardRef<TextInput, TextareaProps>(
  (
    {
      className,
      containerClassName,
      label,
      description,
      errorMessage,
      isRequired,
      disabled,
      variant,
      size = "md",
      rows = 4,
      autoGrow = false,
      maxRows = 10,
      showCount = false,
      avoidKeyboard = false,
      keyboardMode = "lift",
      keyboardOffset = 16,
      keyboardBottomInset = 0,
      onFocus,
      onBlur,
      onContentSizeChange,
      editable,
      accessibilityState,
      style,
      ...props
    },
    ref,
  ) => {
    const [focused, setFocused] = useState(false);
    const invalid = !!errorMessage;
    const isDisabled = textareaIsDisabled(disabled, editable);

    const metrics = METRICS[size];
    /* Both paddings plus the lines themselves — the box a row count asks for. */
    const heightFor = useCallback(
      (lines: number) => lines * metrics.lineHeight + metrics.padding * 2,
      [metrics],
    );

    const minHeight = heightFor(rows);
    const maxHeight = autoGrow ? heightFor(Math.max(rows, maxRows)) : undefined;

    // What the text measures once laid out — only ever raises the floor, since
    // the field never shrinks below `rows` or grows past `maxRows`.
    const [contentHeight, setContentHeight] = useState(0);
    const grownHeight = autoGrow
      ? Math.min(
          Math.max(minHeight, contentHeight + metrics.padding * 2),
          maxHeight ?? Number.POSITIVE_INFINITY,
        )
      : minHeight;

    const length = props.value?.length ?? props.defaultValue?.length ?? 0;
    const over = !!props.maxLength && length >= props.maxLength;

    const placeholderColor = useCSSVariable("--color-muted-foreground");
    const restColor = useCSSVariable("--color-input");
    const focusColor = useCSSVariable("--color-ring");
    const errorColor = useCSSVariable("--color-destructive");

    const slots = textareaVariants({
      variant,
      size,
      disabled: isDisabled,
      over,
    });

    // Border colour is one 0..1 shared value, not a class per state — Uniwind
    // can only swap classes wholesale (the snap this avoids).
    const focus = useSharedValue(0);
    useEffect(() => {
      focus.value = withTiming(focused ? 1 : 0, { duration: FOCUS_DURATION });
    }, [focused, focus]);

    const resting = typeof restColor === "string" ? restColor : "#e5e5e5";
    const active = invalid
      ? typeof errorColor === "string"
        ? errorColor
        : "#ef4444"
      : typeof focusColor === "string"
        ? focusColor
        : "#a3a3a3";
    // An invalid field is tinted even at rest — the error is a fact about the
    // value, not about whether the field happens to be focused.
    const idle = invalid ? active : resting;

    const borderStyle = useAnimatedStyle(() => ({
      borderColor: interpolateColor(focus.value, [0, 1], [idle, active]),
    }));

    const handleFocus = useCallback<NonNullable<TextInputProps["onFocus"]>>(
      (event) => {
        setFocused(true);
        onFocus?.(event);
      },
      [onFocus],
    );

    const handleBlur = useCallback<NonNullable<TextInputProps["onBlur"]>>(
      (event) => {
        setFocused(false);
        onBlur?.(event);
      },
      [onBlur],
    );

    const handleContentSizeChange = useCallback(
      (event: NativeSyntheticEvent<TextInputContentSizeChangeEventData>) => {
        if (autoGrow) {
          setContentHeight(event.nativeEvent.contentSize.height);
        }
        onContentSizeChange?.(event);
      },
      [autoGrow, onContentSizeChange],
    );

    // Type metrics go through `style`, not classes — height is computed from
    // them, and a line height set in two places would disagree with itself.
    const boxStyle = useMemo(
      () => ({
        height: grownHeight,
        lineHeight: metrics.lineHeight,
        paddingTop: metrics.padding,
        paddingBottom: metrics.padding,
        // Android starts the caret in the middle of the box without it.
        textAlignVertical: "top" as const,
      }),
      [grownHeight, metrics],
    );

    const footer =
      errorMessage || description || (showCount && props.maxLength) ? (
        <View className={slots.footer()}>
          {errorMessage ? (
            <Text className={slots.error()}>{errorMessage}</Text>
          ) : description ? (
            <Text className={slots.description()}>{description}</Text>
          ) : (
            <View className="flex-1" />
          )}
          {showCount && props.maxLength ? (
            <Text className={slots.count()}>
              {length}/{props.maxLength}
            </Text>
          ) : null}
        </View>
      ) : null;

    const body = (
      <>
        {label ? (
          <Label
            isRequired={isRequired}
            isInvalid={invalid}
            isDisabled={isDisabled}
          >
            {label}
          </Label>
        ) : null}
        <AnimatedTextInput
          ref={ref}
          multiline
          editable={!isDisabled}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onContentSizeChange={handleContentSizeChange}
          accessibilityLabel={label}
          accessibilityState={{ ...accessibilityState, disabled: isDisabled }}
          aria-required={isRequired}
          aria-invalid={invalid}
          className={slots.field({ className })}
          // Caller styles come last, but never last enough to drop the
          // animated border or the height the row count asked for.
          style={[boxStyle, borderStyle, style]}
          placeholderTextColor={
            typeof placeholderColor === "string" ? placeholderColor : undefined
          }
          {...props}
        />
        {footer}
      </>
    );

    const containerClasses = slots.container({ className: containerClassName });

    // Behind a component boundary, not an `enabled` flag — calling the
    // keyboard hook at all has global consequences: without the keyboard
    // controller installed it switches Android out of adjustResize app-wide.
    if (avoidKeyboard) {
      return (
        <KeyboardAvoider
          // Only while *this* field is the one being typed into. Without it
          // every avoiding field on the screen lifts the moment any field
          // anywhere is tapped, and since they all aim at the same gap above
          // the keyboard, they arrive stacked on top of one another.
          active={focused}
          mode={keyboardMode}
          offset={keyboardOffset}
          bottomInset={keyboardBottomInset}
          className={containerClasses}
        >
          {body}
        </KeyboardAvoider>
      );
    }

    return <View className={containerClasses}>{body}</View>;
  },
);

Textarea.displayName = "Textarea";
