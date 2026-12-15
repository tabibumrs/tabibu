/**
 * Input — a text field with a label, a description and an error line.
 *
 * Focus state animates (150ms border-colour crossfade, on the UI thread)
 * rather than snapping. `outline` draws its own edge for a field on the page;
 * `filled` drops it for one inside a card/sheet, where a second border reads
 * as a seam.
 *
 * ```tsx
 * <Input label="Email" placeholder="you@example.com" startContent={<PencilIcon size={18} />} />
 * ```
 *
 * `startContent`/`endContent` are measured and turned into text padding, and
 * positioned against the field box itself (not the whole component) so a
 * label/description above/below doesn't drift them off-centre. Both are
 * pressable by default (a clear button, show-password eye); pass
 * `interactiveContent={false}` for pure decoration, which also removes it
 * from the accessibility tree. Use `InputGroup` instead for a decorator that
 * isn't part of the field itself (an attached button, a bolted-on select).
 */
import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  TextInput,
  View,
  type LayoutChangeEvent,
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
import { IconColorProvider } from "@/components/ui/icons";
import { KeyboardAvoider } from "@/components/ui/keyboard-avoider";
import { Text, textChildren } from "@/components/ui/text";
import { Label } from "@/components/ui/label";
import { inputContentPadding } from "./input-content-padding";

/** Long enough to read as a transition, short enough not to lag a fast tab. */
const FOCUS_DURATION = 150;

const inputVariants = tv({
  slots: {
    container: "w-full gap-1.5",
    // `font-normal` is here (not just visual weight) because TextInput
    // doesn't go through the Text primitive and inherits nothing — it's what
    // an app's `--font-normal` token attaches to for a custom font.
    field: "w-full rounded-2xl border font-normal text-foreground",
    description: "text-sm text-muted-foreground",
    error: "text-sm text-destructive",
    // The box content is positioned against — just the field, so a label
    // above/description below can't shift it.
    fieldBox: "relative w-full",
    startContent:
      "absolute bottom-0 start-0 top-0 z-10 flex-row items-center justify-center gap-2",
    endContent:
      "absolute bottom-0 end-0 top-0 z-10 flex-row items-center justify-center gap-2",
  },
  variants: {
    variant: {
      // The border colour is animated, so it is deliberately not set here —
      // only the background and the resting border width belong to the class.
      outline: { field: "bg-background" },
      filled: { field: "bg-muted" },
      // Tabibu additions (not upstream PanelUI): `card` sits on a bg-card
      // surface where `outline`'s border would read as a seam (see docs/design.md's
      // "card" convention); `ghost` drops the border for a toolbar-embedded
      // field. Resting border colour for both is handled below via the
      // animated shared value, not this class.
      card: { field: "rounded-xl bg-card" },
      ghost: { field: "bg-transparent" },
    },
    size: {
      // Font size and line height are set below, as literal numbers on the
      // field's own `style` (SIZE_TEXT) — deliberately not here as a class.
      // className is one more layer between "what this says" and "what the
      // native view first paints"; on iOS, a placeholder painted before
      // that resolves and a value painted after is exactly what reads as
      // the typed text landing a couple of pixels below where the
      // placeholder sat the instant the first character commits. A plain
      // `text-*` step would also bundle a taller line height than these
      // fixed field heights want, pushing text below-centre.
      // Content boxes share the field's own horizontal padding, so an icon
      // sits at exactly the inset the text would have started at.
      sm: {
        field: "h-10 px-3",
        startContent: "px-3",
        endContent: "px-3",
      },
      md: {
        field: "h-11 px-3.5",
        startContent: "px-3.5",
        endContent: "px-3.5",
      },
      lg: {
        field: "h-14 px-4",
        startContent: "px-4",
        endContent: "px-4",
      },
    },
    multiline: {
      // Grows instead of a fixed height; text starts at the top (not centred,
      // which would drift as lines are typed) and leading is restored to
      // separate lines. Content follows text to the top for the same reason.
      true: {
        field: "h-auto min-h-24 py-3 leading-normal",
        startContent: "bottom-auto py-3",
        endContent: "bottom-auto py-3",
      },
    },
    disabled: {
      true: {
        field: "opacity-[0.64]",
        startContent: "opacity-[0.64]",
        endContent: "opacity-[0.64]",
      },
    },
  },
  defaultVariants: {
    variant: "outline",
    size: "md",
  },
});

type InputVariantProps = VariantProps<typeof inputVariants>;

/**
 * `fontSize`/`lineHeight` per `size`, applied as literal numbers on the
 * field's own `style` — not just className (see the `size` variant's own
 * comment above for why). `lineHeight` is barely above `fontSize`, just
 * enough to clear descenders, not the fuller leading a `text-*` step would
 * bundle in.
 */
const SIZE_TEXT: Record<
  NonNullable<InputVariantProps["size"]>,
  { fontSize: number; lineHeight: number }
> = {
  sm: { fontSize: 14, lineHeight: 15 },
  md: { fontSize: 16, lineHeight: 19 },
  lg: { fontSize: 16, lineHeight: 19 },
};

export interface InputProps
  extends TextInputProps, Omit<InputVariantProps, "disabled" | "multiline"> {
  className?: string;
  containerClassName?: string;
  label?: string;
  description?: string;
  /** Error message. When set, the field renders in its invalid state. */
  errorMessage?: string;
  /** Marks the field required — an asterisk on the label, and the a11y state. */
  isRequired?: boolean;
  disabled?: boolean;
  /**
   * Content inside the field, before the text — usually an icon. Measured, so
   * the text is padded clear of it. `start`, not `left`, so it swaps sides
   * under `Direction dir="rtl"`.
   */
  startContent?: ReactNode;
  /** Content inside the field, after the text — an icon, a unit, a count. */
  endContent?: ReactNode;
  /**
   * Whether touches reach the content. On by default, so a button placed in
   * the field (clear ✕, show-password eye) is pressable, while a miss around
   * it still lands on the field and puts the caret in. Turn off for pure
   * decoration — every pixel then focuses the field, and the content drops
   * out of the accessibility tree.
   */
  interactiveContent?: boolean;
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

export const Input = forwardRef<TextInput, InputProps>(
  (
    {
      className,
      containerClassName,
      label,
      description,
      errorMessage,
      isRequired,
      disabled,
      startContent,
      endContent,
      interactiveContent = true,
      variant,
      size,
      avoidKeyboard = false,
      keyboardMode = "lift",
      keyboardOffset = 16,
      keyboardBottomInset = 0,
      onFocus,
      onBlur,
      style,
      ...props
    },
    ref,
  ) => {
    const [focused, setFocused] = useState(false);
    const invalid = !!errorMessage;
    // Measured so the text can be padded clear of the content, whatever it
    // turns out to be — an icon, a unit, a two-word label.
    const [startWidth, setStartWidth] = useState(0);
    const [endWidth, setEndWidth] = useState(0);
    // Once true, stays true (not `startContent || endContent` read fresh) —
    // a dynamically appearing endContent (e.g. a clear ✕) would otherwise
    // toggle the wrapper View, moving TextInput in the tree and forcing React
    // to remount it, losing focus.
    const hasFieldBox = useRef(false);
    if (startContent || endContent) hasFieldBox.current = true;

    const placeholderColor = useCSSVariable("--color-muted-foreground");
    const restColor = useCSSVariable("--color-input");
    // Tabibu additions: `card`'s resting border reads against `bg-card`
    // (see the `card`/`ghost` variant comment above); `ghost` has none.
    const borderColorToken = useCSSVariable("--color-border");
    const focusColor = useCSSVariable("--color-ring");
    const errorColor = useCSSVariable("--color-destructive");

    const slots = inputVariants({
      variant,
      size,
      multiline: !!props.multiline,
      disabled: !!disabled,
    });
    // Multiline keeps the `leading-normal` className gives it (see the
    // `multiline` variant's own comment) — this tight single-line value
    // would only fight it, since inline `style` wins over className.
    const sizeText = props.multiline ? null : SIZE_TEXT[size ?? "md"];

    // Border colour is one 0..1 shared value, not a class per state — Uniwind
    // can only swap classes wholesale (the snap this avoids).
    const focus = useSharedValue(0);
    useEffect(() => {
      focus.value = withTiming(focused ? 1 : 0, { duration: FOCUS_DURATION });
    }, [focused, focus]);

    const resting =
      variant === "ghost"
        ? "transparent"
        : variant === "card"
          ? typeof borderColorToken === "string"
            ? borderColorToken
            : "#e5e5e5"
          : typeof restColor === "string"
            ? restColor
            : "#e5e5e5";
    const active =
      variant === "ghost"
        ? "transparent"
        : invalid
          ? typeof errorColor === "string"
            ? errorColor
            : "#ef4444"
          : typeof focusColor === "string"
            ? focusColor
            : "#a3a3a3";
    // An invalid field is tinted even at rest — the error is a fact about the
    // value, not about whether the field happens to be focused. Ghost never
    // shows a border either way (it never had one), even while invalid.
    const idle =
      variant === "ghost" ? "transparent" : invalid ? active : resting;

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

    const handleStartLayout = useCallback((event: LayoutChangeEvent) => {
      setStartWidth(event.nativeEvent.layout.width);
    }, []);

    const handleEndLayout = useCallback((event: LayoutChangeEvent) => {
      setEndWidth(event.nativeEvent.layout.width);
    }, []);

    const startPadding = inputContentPadding(startWidth, !!startContent);
    const endPadding = inputContentPadding(endWidth, !!endContent);

    /*
     * The content is quieter than the value. An icon at the same weight as the
     * text reads as part of what was typed, and the placeholder colour is
     * already the field's own word for "not the value".
     */
    const iconColor =
      typeof placeholderColor === "string" ? placeholderColor : undefined;

    const field = (
      <AnimatedTextInput
        ref={ref}
        editable={!disabled}
        onFocus={handleFocus}
        onBlur={handleBlur}
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        aria-required={isRequired}
        aria-invalid={invalid}
        className={slots.field({ className })}
        style={[
          borderStyle,
          sizeText,
          // Only the side that has content, and only once it has been
          // measured — a 0 here would wipe out the field's own padding.
          startPadding ? { paddingStart: startPadding } : null,
          endPadding ? { paddingEnd: endPadding } : null,
          // Caller styles come last so InputGroup can pad the field around its
          // decorators, but never last enough to drop the animated border.
          style,
        ]}
        placeholderTextColor={
          typeof placeholderColor === "string" ? placeholderColor : undefined
        }
        {...props}
      />
    );

    const body = (
      <>
        {label ? (
          <Label
            isRequired={isRequired}
            isInvalid={invalid}
            isDisabled={!!disabled}
          >
            {label}
          </Label>
        ) : null}
        {hasFieldBox.current ? (
          // Only wrapped when there is (or was ever) content to position — an
          // extra View per field is a real cost across a long form otherwise.
          <View className={slots.fieldBox()}>
            {startContent ? (
              <View
                onLayout={handleStartLayout}
                pointerEvents={interactiveContent ? "box-none" : "none"}
                accessibilityElementsHidden={!interactiveContent}
                importantForAccessibility={
                  interactiveContent ? "auto" : "no-hide-descendants"
                }
                className={slots.startContent()}
              >
                <IconColorProvider color={iconColor}>
                  {textChildren(startContent)}
                </IconColorProvider>
              </View>
            ) : null}
            {field}
            {endContent ? (
              <View
                onLayout={handleEndLayout}
                pointerEvents={interactiveContent ? "box-none" : "none"}
                accessibilityElementsHidden={!interactiveContent}
                importantForAccessibility={
                  interactiveContent ? "auto" : "no-hide-descendants"
                }
                className={slots.endContent()}
              >
                <IconColorProvider color={iconColor}>
                  {textChildren(endContent)}
                </IconColorProvider>
              </View>
            ) : null}
          </View>
        ) : (
          field
        )}
        {errorMessage ? (
          <Text className={slots.error()}>{errorMessage}</Text>
        ) : description ? (
          <Text className={slots.description()}>{description}</Text>
        ) : null}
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

Input.displayName = "Input";
