/**
 * TextAnimation — the five ways a piece of text arrives.
 *
 * ```tsx
 * <TextAnimation.Typing text="Everything ships with its accessibility done" />
 * <TextAnimation.Rotating text={['fast', 'native', 'yours']} />
 * <TextAnimation.Counting value={2048} />
 * <TextAnimation.Sliding value={price} decimals={2} />
 * <TextAnimation.Scrolling value={120} step={10} />
 * ```
 *
 * All five share `duration`/`delay`/`loop`/`enabled`, settable once on the
 * `TextAnimation` root as defaults for everything inside it.
 *
 * Nested `Text` gets real line-breaking but can't be transformed (a
 * `translateY` on it is ignored), so `Typing`/`Counting` (animate a whole
 * string) stay real text; the three that slide glyphs past each other lay
 * out as rows of views instead, trading line-breaking for the transform —
 * fine since none of them is ever a paragraph.
 *
 * `Counting` runs its value on the UI thread and only crosses back to React
 * state when the *rounded* number changes (a couple dozen times, not sixty a
 * frame); `Sliding`/`Scrolling` never cross back — every digit is already
 * rendered, and the animation is just a transform on a column of them.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Text as RNText, View, type ViewProps } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { tv } from 'tailwind-variants';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/lib/cn';
import { Text, type TextProps } from '@/components/ui/text';

const AnimatedText = Animated.createAnimatedComponent(RNText);

/** How long a caret spends lit, and then dark. */
const CARET_PERIOD = 520;
/** The spring every number rides. Slow enough to read the digits going past. */
const NUMBER_SPRING = { damping: 26, stiffness: 90, mass: 1 } as const;
/** How far a rotating phrase travels, in points. */
const ROTATE_DISTANCE = 22;

const textAnimationVariants = tv({
  slots: {
    /*
     * `tabular-nums` on everything numeric, without exception — proportional
     * digits are different widths, so a rolling number would shove its
     * neighbours back and forth as it rolls.
     */
    digits: 'flex-row items-center tabular-nums',
    column: 'items-center',
    caret: 'text-foreground',
    highlight: 'rounded-lg bg-secondary',
  },
});

/* -------------------------------------------------------------------------- */
/* Root                                                                       */
/* -------------------------------------------------------------------------- */

interface TextAnimationContextValue {
  duration?: number;
  delay?: number;
  loop?: boolean;
  enabled?: boolean;
}

const TextAnimationContext = createContext<TextAnimationContextValue>({});

export interface TextAnimationProps extends ViewProps {
  className?: string;
  /**
   * How long one pass takes, in milliseconds. What that measures depends on
   * the part: a keystroke for `Typing`, a phrase's turn on screen for
   * `Rotating`, the whole journey for the three that count.
   */
  duration?: number;
  /** How long to wait before starting, in milliseconds. */
  delay?: number;
  /** Start again from the beginning when the run finishes. */
  loop?: boolean;
  /**
   * Animate at all. `false` draws the finished text or the final number
   * immediately, which is also what a reduced-motion setting does.
   */
  enabled?: boolean;
  children?: ReactNode;
}

/**
 * Shared configuration, and a row to lay the parts out in.
 *
 * Optional in every case — each part works standalone with its own props, and
 * this is only here so a line with three of them in it says `duration` once.
 */
function TextAnimationRoot({
  className,
  duration,
  delay,
  loop,
  enabled,
  children,
  ...props
}: TextAnimationProps) {
  const value = useMemo(
    () => ({ duration, delay, loop, enabled }),
    [delay, duration, enabled, loop]
  );

  return (
    <TextAnimationContext.Provider value={value}>
      <View className={cn('flex-row items-center', className)} {...props}>
        {children}
      </View>
    </TextAnimationContext.Provider>
  );
}
TextAnimationRoot.displayName = 'TextAnimation';

/**
 * The part's own prop, then the root's, then the part's own default.
 * Written out rather than chained `??`, which would take the root's value
 * over an explicit `false` on the part.
 */
function useShared<K extends keyof TextAnimationContextValue>(
  key: K,
  own: TextAnimationContextValue[K],
  fallback: NonNullable<TextAnimationContextValue[K]>
): NonNullable<TextAnimationContextValue[K]> {
  const inherited = useContext(TextAnimationContext);
  return (own ?? inherited[key] ?? fallback) as NonNullable<TextAnimationContextValue[K]>;
}

/**
 * The same colour at a given alpha — a gradient stop of `transparent` is
 * black at zero alpha on Android, so a fade to it smears grey on the way.
 */
function withAlpha(color: string, alpha: number): string {
  if (color.startsWith('#')) {
    const hex = color.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split('')
            .map((c) => c + c)
            .join('')
        : hex.slice(0, 6);
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    if (Number.isNaN(r + g + b)) return color;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  const channels = color.match(/rgba?\(([^)]+)\)/)?.[1];
  if (channels) {
    const [r, g, b] = channels.split(',').map((part) => part.trim());
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return color;
}

/** True when nothing should move: asked for, or asked for by the system. */
function useStill(enabled: boolean): boolean {
  return useReducedMotion() || !enabled;
}

/* -------------------------------------------------------------------------- */
/* Typing                                                                     */
/* -------------------------------------------------------------------------- */

export interface TextAnimationTypingProps extends Omit<TextProps, 'children'> {
  className?: string;
  /**
   * What to type. An array is typed, held, erased and replaced by the next,
   * which is the shape a rotating headline wants.
   */
  text: string | string[];
  /** Milliseconds per keystroke. */
  duration?: number;
  /** Milliseconds before the first keystroke. */
  delay?: number;
  /** How long a finished string sits before it is erased, in milliseconds. */
  hold?: number;
  /** Start again after the last string. Only means anything for an array. */
  loop?: boolean;
  /** Draw a blinking caret after the text. */
  caret?: boolean;
  /** Styles the caret. */
  caretClassName?: string;
  /** Called once the last string has finished being typed. */
  onDone?: () => void;
  enabled?: boolean;
}

/**
 * A string arriving one character at a time.
 *
 * The text is React state, not UI-thread — each character is a new string
 * and a re-render regardless, which is fine at a keystroke every ~50ms.
 *
 * Reserves no space: a growing line pushes content below it down the screen
 * on every keystroke, so give the container a height or type into one.
 */
function TextAnimationTyping({
  className,
  text,
  duration,
  delay,
  hold = 1400,
  loop,
  caret = false,
  caretClassName,
  onDone,
  enabled,
  ...props
}: TextAnimationTypingProps) {
  const step = useShared('duration', duration, 55);
  const wait = useShared('delay', delay, 0);
  const repeat = useShared('loop', loop, false);
  const still = useStill(useShared('enabled', enabled, true));

  const strings = useMemo(() => (typeof text === 'string' ? [text] : text), [text]);
  const [shown, setShown] = useState(() => (still ? (strings[0] ?? '') : ''));
  const [typing, setTyping] = useState(false);

  // Held in a ref so the effect below does not restart the whole run every
  // time the caller passes a new inline arrow function.
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (still) {
      setShown(strings[0] ?? '');
      setTyping(false);
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;

    const run = (index: number) => {
      const value = strings[index] ?? '';
      let at = 0;
      setTyping(true);

      const type = () => {
        if (cancelled) return;
        setShown(value.slice(0, at));
        if (at < value.length) {
          at += 1;
          timers.push(setTimeout(type, step));
          return;
        }
        setTyping(false);
        const last = index === strings.length - 1;
        if (last && !repeat) {
          done.current?.();
          return;
        }
        timers.push(setTimeout(() => erase(value, index), hold));
      };

      type();
    };

    const erase = (value: string, index: number) => {
      if (cancelled) return;
      let at = value.length;
      setTyping(true);

      const back = () => {
        if (cancelled) return;
        setShown(value.slice(0, at));
        if (at > 0) {
          at -= 1;
          timers.push(setTimeout(back, step));
          return;
        }
        setTyping(false);
        run(index === strings.length - 1 ? 0 : index + 1);
      };

      back();
    };

    timers.push(setTimeout(() => run(0), wait));

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [hold, repeat, step, still, strings, wait]);

  return (
    /*
     * The caret is nested inside the text, not laid out beside it as a
     * sibling — a sibling would sit at the right of the whole block once a
     * line wraps, instead of after the last character on whichever line
     * typing has reached.
     */
    <Text className={className} {...props}>
      {shown}
      {caret ? <TypingCaret blinking={!typing} still={still} className={caretClassName} /> : null}
    </Text>
  );
}
TextAnimationTyping.displayName = 'TextAnimation.Typing';

/**
 * The caret: solid while characters arrive, blinking while they don't (says
 * "waiting" rather than "finished"). A glyph, not a view — only a glyph
 * takes part in line-breaking and is sized correctly by its own font.
 */
function TypingCaret({
  blinking,
  still,
  className,
}: {
  blinking: boolean;
  still: boolean;
  className?: string;
}) {
  const { caret } = textAnimationVariants();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (still || !blinking) {
      cancelAnimation(opacity);
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: CARET_PERIOD }),
        withTiming(0, { duration: CARET_PERIOD })
      ),
      -1,
      false
    );
    return () => cancelAnimation(opacity);
  }, [blinking, opacity, still]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <AnimatedText
      // Decorative: the text it follows is what a screen reader should read.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={style}
      className={caret({ className })}
    >
      {'\u258F'}
    </AnimatedText>
  );
}

/* -------------------------------------------------------------------------- */
/* Rotating                                                                   */
/* -------------------------------------------------------------------------- */

export interface TextAnimationRotatingProps extends Omit<TextProps, 'children'> {
  className?: string;
  /** The phrases to cycle. One string never rotates, which is a valid state. */
  text: string | string[];
  /** How long each phrase holds, in milliseconds. */
  duration?: number;
  /** Milliseconds before the first change. */
  delay?: number;
  enabled?: boolean;
}

/**
 * One phrase replaced by the next, outgoing leaving upward and incoming
 * arriving from below.
 *
 * The box is sized by the longest phrase, not the current one — resizing per
 * phrase would jump the surrounding layout, and sizing to just the first
 * phrase would clip longer ones. The width comes from a sizer: every phrase
 * laid out invisibly in a zero-height view (Yoga still takes width from
 * children even at zero height).
 */
function TextAnimationRotating({
  className,
  text,
  duration,
  delay,
  enabled,
  ...props
}: TextAnimationRotatingProps) {
  const period = useShared('duration', duration, 2200);
  const wait = useShared('delay', delay, 0);
  const still = useStill(useShared('enabled', enabled, true));

  const phrases = useMemo(() => (typeof text === 'string' ? [text] : text), [text]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (still || phrases.length < 2) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      setIndex((current) => (current + 1) % phrases.length);
      interval = setInterval(
        () => setIndex((current) => (current + 1) % phrases.length),
        period
      );
    }, wait + period);

    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, [period, phrases.length, still, wait]);

  return (
    <View className={cn('overflow-hidden', className)}>
      {/* The sizer. No height, so it contributes nothing but width, and
          invisible, so what it contributes is only a measurement. */}
      <View style={{ height: 0 }} pointerEvents="none" accessibilityElementsHidden>
        {phrases.map((phrase, at) => (
          // Index folded into the key, not just the phrase text: two callers'
          // phrases can genuinely collide, and a bare `key={phrase}` then
          // hands React a duplicate-key reconciliation crash, not a warning.
          <Text key={`${at}-${phrase}`} {...props} className="opacity-0">
            {phrase}
          </Text>
        ))}
      </View>

      {phrases.map((phrase, at) => (
        <RotatingPhrase
          key={`${at}-${phrase}`}
          phrase={phrase}
          // The first is laid out in flow and gives the box its height; the
          // rest are stacked over it, so one line is the height whichever
          // phrase is showing.
          measured={at === 0}
          active={at === index}
          still={still}
          textProps={props}
        />
      ))}
    </View>
  );
}
TextAnimationRotating.displayName = 'TextAnimation.Rotating';

function RotatingPhrase({
  phrase,
  measured,
  active,
  still,
  textProps,
}: {
  phrase: string;
  measured: boolean;
  active: boolean;
  still: boolean;
  textProps: Omit<TextProps, 'children'>;
}) {
  const travel = useSharedValue(active ? 0 : ROTATE_DISTANCE);
  const opacity = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    if (still) {
      travel.value = active ? 0 : ROTATE_DISTANCE;
      opacity.value = active ? 1 : 0;
      return;
    }
    if (active) {
      // From below, not from wherever it was left: a phrase coming back after
      // a full cycle should arrive the same way it did the first time.
      travel.value = ROTATE_DISTANCE;
      travel.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) });
      opacity.value = withTiming(1, { duration: 240 });
    } else {
      travel.value = withTiming(-ROTATE_DISTANCE, {
        duration: 300,
        easing: Easing.in(Easing.cubic),
      });
      opacity.value = withTiming(0, { duration: 200 });
    }
  }, [active, opacity, still, travel]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: travel.value }],
  }));

  return (
    <Animated.View
      style={[style, measured ? undefined : { position: 'absolute', left: 0, right: 0 }]}
      // Only the phrase on screen is announced. All of them are laid out, and
      // a screen reader reading the whole list is the cost of that.
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      <Text {...textProps}>{phrase}</Text>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Counting                                                                   */
/* -------------------------------------------------------------------------- */

/** Formats a number the way both counting parts agree to. */
function useFormatter(decimals: number, formatOptions?: Intl.NumberFormatOptions) {
  return useMemo(() => {
    if (formatOptions) {
      try {
        const format = new Intl.NumberFormat(undefined, formatOptions);
        return (value: number) => format.format(value);
      } catch {
        // Some engines ship a partial Intl; fall through to the plain form.
      }
    }
    return (value: number) => value.toFixed(decimals);
  }, [decimals, formatOptions]);
}

export interface TextAnimationCountingProps extends Omit<TextProps, 'children'> {
  className?: string;
  /** Where the number ends up. */
  value: number;
  /** Where it starts from. Defaults to zero. */
  from?: number;
  /** How long the whole journey takes, in milliseconds. */
  duration?: number;
  /** Milliseconds before it starts. */
  delay?: number;
  /** Digits after the point. */
  decimals?: number;
  /**
   * Formatting for the number, as `Intl.NumberFormat` options — a currency, a
   * percentage, grouped thousands. Falls back to a plain fixed-point string on
   * an engine whose `Intl` cannot do it.
   */
  formatOptions?: Intl.NumberFormatOptions;
  enabled?: boolean;
}

/**
 * A number counting up to itself. Rewritten from a Reanimated reaction, not
 * plain state — sixty re-renders a second would drop frames elsewhere on
 * the screen, so only the rounded value crosses back to JS, at most once
 * per actual change.
 */
function TextAnimationCounting({
  className,
  value,
  from = 0,
  duration,
  delay,
  decimals = 0,
  formatOptions,
  enabled,
  ...props
}: TextAnimationCountingProps) {
  const span = useShared('duration', duration, 1200);
  const wait = useShared('delay', delay, 0);
  const still = useStill(useShared('enabled', enabled, true));

  const format = useFormatter(decimals, formatOptions);
  const progress = useSharedValue(still ? value : from);
  const [shown, setShown] = useState(() => (still ? value : from));

  useEffect(() => {
    if (still) {
      cancelAnimation(progress);
      progress.value = value;
      setShown(value);
      return;
    }
    progress.value = from;
    const timer = setTimeout(() => {
      progress.value = withTiming(value, {
        duration: span,
        // Fast at first and settling at the end, which is what makes the last
        // few digits readable instead of a blur that stops.
        easing: Easing.out(Easing.cubic),
      });
    }, wait);

    return () => {
      clearTimeout(timer);
      cancelAnimation(progress);
    };
  }, [from, progress, span, still, value, wait]);

  const factor = 10 ** decimals;

  useAnimatedReaction(
    () => Math.round(progress.value * factor) / factor,
    (current, previous) => {
      if (current !== previous) runOnJS(setShown)(current);
    },
    [factor]
  );

  return (
    <Text
      // The final value, always: a screen reader should be told the number,
      // not read a slot machine.
      accessibilityLabel={format(value)}
      className={cn('tabular-nums', className)}
      {...props}
    >
      {format(shown)}
    </Text>
  );
}
TextAnimationCounting.displayName = 'TextAnimation.Counting';

/* -------------------------------------------------------------------------- */
/* Sliding                                                                    */
/* -------------------------------------------------------------------------- */

export interface TextAnimationSlidingProps extends ViewProps {
  className?: string;
  /** The number to show. Each digit rolls to its new value independently. */
  value: number;
  /** Digits after the point. */
  decimals?: number;
  /** Pad the whole part to this many digits with leading zeroes. */
  padStart?: number;
  /** A separator every three digits — `','` for `1,024`. */
  thousandSeparator?: string;
  /** The decimal mark. */
  decimalSeparator?: string;
  /** Styles the digits. */
  textClassName?: string;
  /** Size of the digits, as on `Text`. */
  size?: TextProps['size'];
  /** Weight of the digits, as on `Text`. */
  weight?: TextProps['weight'];
  /** Milliseconds before the roll starts. */
  delay?: number;
  enabled?: boolean;
}

/**
 * An odometer: every digit is a column of ten, rolling to the one it should
 * show. Nothing is measured at runtime — a column moves by a fraction of
 * its own height, so no `onLayout` or per-digit re-render is needed. Its
 * height comes from one hidden `0` kept in flow.
 */
function TextAnimationSliding({
  className,
  value,
  decimals = 0,
  padStart = 1,
  thousandSeparator,
  decimalSeparator = '.',
  textClassName,
  size,
  weight,
  delay,
  enabled,
  ...props
}: TextAnimationSlidingProps) {
  const wait = useShared('delay', delay, 0);
  const still = useStill(useShared('enabled', enabled, true));
  const { digits } = textAnimationVariants();

  const { whole, fraction, negative } = useMemo(() => {
    const absolute = Math.abs(value);
    const fixed = absolute.toFixed(decimals);
    const [left = '0', right = ''] = fixed.split('.');
    return {
      whole: left.padStart(padStart, '0'),
      fraction: right,
      negative: value < 0,
    };
  }, [decimals, padStart, value]);

  const columns: ReactNode[] = [];

  whole.split('').forEach((digit, index) => {
    const fromEnd = whole.length - index - 1;
    columns.push(
      <SlidingColumn
        key={`w${index}`}
        digit={Number(digit)}
        delay={wait}
        still={still}
        className={textClassName}
        size={size}
        weight={weight}
      />
    );
    if (thousandSeparator && fromEnd > 0 && fromEnd % 3 === 0) {
      columns.push(
        <Text key={`s${index}`} size={size} weight={weight} className={textClassName}>
          {thousandSeparator}
        </Text>
      );
    }
  });

  if (fraction) {
    columns.push(
      <Text key="point" size={size} weight={weight} className={textClassName}>
        {decimalSeparator}
      </Text>
    );
    fraction.split('').forEach((digit, index) => {
      columns.push(
        <SlidingColumn
          key={`f${index}`}
          digit={Number(digit)}
          delay={wait}
          still={still}
          className={textClassName}
          size={size}
          weight={weight}
        />
      );
    });
  }

  return (
    <View
      // The number as one thing, so a screen reader says "1,024" rather than
      // reading four columns of ten digits each.
      accessibilityRole="text"
      accessibilityLabel={`${negative ? '-' : ''}${whole}${fraction ? decimalSeparator + fraction : ''}`}
      className={digits({ className })}
      {...props}
    >
      {negative ? (
        <Text size={size} weight={weight} className={textClassName}>
          −
        </Text>
      ) : null}
      {columns}
    </View>
  );
}
TextAnimationSliding.displayName = 'TextAnimation.Sliding';

const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function SlidingColumn({
  digit,
  delay,
  still,
  className,
  size,
  weight,
}: {
  digit: number;
  delay: number;
  still: boolean;
  className?: string;
  size?: TextProps['size'];
  weight?: TextProps['weight'];
}) {
  const { column } = textAnimationVariants();
  const offset = useSharedValue(still ? digit : 0);

  useEffect(() => {
    if (still) {
      cancelAnimation(offset);
      offset.value = digit;
      return;
    }
    const timer = setTimeout(() => {
      offset.value = withSpring(digit, NUMBER_SPRING);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimation(offset);
    };
  }, [delay, digit, offset, still]);

  /*
   * A percentage of the column's own height, so nothing has to be measured.
   * The column is ten digits tall; moving it by `-n/10` of that puts the nth
   * one in the window, whatever the font size turns out to be.
   */
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: `${(-offset.value / TEN.length) * 100}%` }],
  }));

  return (
    <View className="overflow-hidden">
      {/* In flow and invisible: it is what gives the window a digit's height
          and a digit's width without either being a number in the source. */}
      <Text size={size} weight={weight} className={cn('opacity-0', className)}>
        0
      </Text>
      <Animated.View style={[style, { position: 'absolute', top: 0 }]} className={column()}>
        {TEN.map((n) => (
          <Text key={n} size={size} weight={weight} className={cn('tabular-nums', className)}>
            {n}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Scrolling                                                                  */
/* -------------------------------------------------------------------------- */

export interface TextAnimationScrollingProps extends ViewProps {
  className?: string;
  /** The value to land on. */
  value: number;
  /** The gap between the values either side of it. */
  step?: number;
  /** How many values to show above and below the one in the window. */
  around?: number;
  /** How long the run takes, in milliseconds. */
  duration?: number;
  /** Milliseconds before it starts. */
  delay?: number;
  /** Formatting for each value, as `Intl.NumberFormat` options. */
  formatOptions?: Intl.NumberFormatOptions;
  /** Styles the values. */
  textClassName?: string;
  /** Size of the values, as on `Text`. */
  size?: TextProps['size'];
  /** Weight of the values, as on `Text`. */
  weight?: TextProps['weight'];
  /**
   * Draw a band behind the value in the window, so the one being chosen is
   * told apart from the scale around it.
   */
  highlight?: boolean;
  /** Styles that band. */
  highlightClassName?: string;
  /**
   * What the top/bottom of the window fade into — a theme token name or any
   * colour; the fade is painted, so it must match whatever's actually behind
   * the window. Defaults to `--color-background`. `false` turns the fade off,
   * for a window on a surface that isn't one flat colour.
   */
  fadeColor?: string | false;
  enabled?: boolean;
}

/**
 * A column of values scrolling past a window, coming to rest on one.
 *
 * Differs from `Sliding` in what it tells the reader: an odometer says *this
 * number changed*, this says *this number was chosen from a scale* (the
 * values either side are that scale). Use it for a target/threshold/picked
 * quantity, not a plain value change.
 */
function TextAnimationScrolling({
  className,
  value,
  step = 1,
  around = 2,
  duration,
  delay,
  formatOptions,
  textClassName,
  size,
  weight,
  highlight = false,
  highlightClassName,
  fadeColor = '--color-background',
  enabled,
  ...props
}: TextAnimationScrollingProps) {
  const span = useShared('duration', duration, 1400);
  const wait = useShared('delay', delay, 0);
  const still = useStill(useShared('enabled', enabled, true));
  const { column, highlight: band } = textAnimationVariants();

  const token = useCSSVariable(
    typeof fadeColor === 'string' && fadeColor.startsWith('--')
      ? fadeColor
      : '--color-background'
  );
  const resolvedToken = typeof token === 'string' ? token : undefined;
  const fade =
    fadeColor === false
      ? undefined
      : (fadeColor.startsWith('--') ? resolvedToken : fadeColor) ?? resolvedToken;

  const format = useFormatter(0, formatOptions);

  // The window shows `around` either side of the resting value, so the run
  // starts that many steps below zero and ends that many above the target.
  const values = useMemo(() => {
    const out: number[] = [];
    for (let i = -around; value + around * step >= i * step; i += 1) {
      out.push(i * step);
      if (out.length > 400) break;
    }
    return out;
  }, [around, step, value]);

  const rows = around * 2 + 1;
  /*
   * The chosen value belongs in the middle of the window, so the column rests
   * `around` short of its own index — landing on the index itself would push
   * it to the top edge, reading as overshot.
   */
  const found = values.indexOf(value);
  const target = Math.max(0, (found >= 0 ? found : values.length - 1) - around);

  const offset = useSharedValue(still ? target : 0);

  useEffect(() => {
    if (still) {
      cancelAnimation(offset);
      offset.value = target;
      return;
    }
    offset.value = 0;
    const timer = setTimeout(() => {
      offset.value = withTiming(target, {
        duration: span,
        easing: Easing.out(Easing.cubic),
      });
    }, wait);
    return () => {
      clearTimeout(timer);
      cancelAnimation(offset);
    };
  }, [offset, span, still, target, wait]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: `${(-offset.value / values.length) * 100}%` }],
  }));

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={format(value)}
      className={cn('overflow-hidden', className)}
      {...props}
    >
      {/* `rows` invisible values in flow: the window is as tall as the number
          of rows asked for, at whatever height the font makes them. */}
      <View className="opacity-0">
        {Array.from({ length: rows }, (_, i) => (
          <Text key={i} size={size} weight={weight} className={textClassName}>
            0
          </Text>
        ))}
      </View>

      {/* Behind the column, so the value reads on top of it rather than
          through it. One row tall and in the middle, which is where the run
          comes to rest. */}
      {highlight ? (
        <View
          pointerEvents="none"
          className={band({ className: highlightClassName })}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${(around / rows) * 100}%`,
            height: `${(1 / rows) * 100}%`,
          }}
        />
      ) : null}

      <Animated.View
        style={[style, { position: 'absolute', top: 0, left: 0, right: 0 }]}
        className={column()}
      >
        {values.map((entry) => (
          <Text
            key={entry}
            size={size}
            weight={weight}
            className={cn('tabular-nums', textClassName)}
          >
            {format(entry)}
          </Text>
        ))}
      </Animated.View>

      {/* Fades the neighbours into the surface so the column reads as
          continuing past them, not as a flat list with no answer picked.
          Painted, not masked — a mask needs a native module. */}
      {fade ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={[fade, withAlpha(fade, 0)]}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: `${(around / rows) * 100}%`,
            }}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[withAlpha(fade, 0), fade]}
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: `${(around / rows) * 100}%`,
            }}
          />
        </>
      ) : null}
    </View>
  );
}
TextAnimationScrolling.displayName = 'TextAnimation.Scrolling';

export const TextAnimation = Object.assign(TextAnimationRoot, {
  Typing: TextAnimationTyping,
  Rotating: TextAnimationRotating,
  Counting: TextAnimationCounting,
  Sliding: TextAnimationSliding,
  Scrolling: TextAnimationScrolling,
});
