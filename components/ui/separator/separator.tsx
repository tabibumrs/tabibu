/**
 * Separator — a rule between content. Orientation is a prop (not inferred)
 * because RN has no border shorthand that survives a flex row, so the
 * component has to know which axis carries the thickness.
 *
 * ```tsx
 * <Separator />
 * <Separator orientation="vertical" />
 * <Separator>or</Separator>
 * ```
 *
 * A vertical separator needs the parent to give it a height, or it measures
 * zero. Children label a horizontal separator only (a stacked word isn't a
 * divider) and render as two rules flanking centred content.
 */
import { forwardRef, isValidElement, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import { tv, type VariantProps } from 'tailwind-variants';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/cn';

const separatorVariants = tv({
  base: 'bg-border',
  variants: {
    orientation: {
      horizontal: 'w-full',
      vertical: 'h-full',
    },
    variant: {
      thin: '',
      thick: '',
    },
  },
  compoundVariants: [
    // Thickness is on whichever axis is *not* the length, so it cannot be
    // expressed by the orientation and variant classes independently.
    { orientation: 'horizontal', variant: 'thin', class: 'h-px' },
    { orientation: 'horizontal', variant: 'thick', class: 'h-1' },
    { orientation: 'vertical', variant: 'thin', class: 'w-px' },
    { orientation: 'vertical', variant: 'thick', class: 'w-1' },
  ],
  defaultVariants: {
    orientation: 'horizontal',
    variant: 'thin',
  },
});

export interface SeparatorProps
  extends ViewProps,
    VariantProps<typeof separatorVariants> {
  className?: string;
  /**
   * Thickness in pixels, overriding the variant. Sets the height of a
   * horizontal separator and the width of a vertical one.
   */
  thickness?: number;
  /**
   * Whether the separator is purely visual (skipped by screen readers). Set
   * false when the split itself carries meaning. A labelled separator is
   * never decorative — its label is always read.
   */
  decorative?: boolean;
  /**
   * Optional label breaking a horizontal rule (e.g. "or"). A string is
   * wrapped in the muted label style; an element renders as-is. Ignored on
   * the vertical axis.
   */
  children?: ReactNode;
  /** Styles the label text of a labelled separator. */
  labelClassName?: string;
}

export const Separator = forwardRef<View, SeparatorProps>(
  (
    {
      className,
      labelClassName,
      orientation = 'horizontal',
      variant,
      thickness,
      decorative = true,
      children,
      style,
      ...props
    },
    ref
  ) => {
    const hasLabel =
      orientation === 'horizontal' && children != null && children !== false;

    // Labelled: always announces as a separator regardless of `decorative`
    // (the label carries meaning); flanking rules are hidden from the reader.
    if (hasLabel) {
      const rule = separatorVariants({ orientation, variant });
      const ruleStyle =
        thickness !== undefined ? { height: thickness } : undefined;

      return (
        <View
          ref={ref}
          role="separator"
          aria-orientation="horizontal"
          className={cn('w-full flex-row items-center gap-3', className)}
          style={style}
          {...props}
        >
          <View aria-hidden className={rule} style={[styles.flex, ruleStyle]} />
          {isValidElement(children) ? (
            children
          ) : (
            <Text size="xs" muted className={labelClassName}>
              {children}
            </Text>
          )}
          <View aria-hidden className={rule} style={[styles.flex, ruleStyle]} />
        </View>
      );
    }

    return (
      <View
        ref={ref}
        // `role` rather than `accessibilityRole` — React Native's older role list
        // has no separator, the ARIA-aligned one does.
        role={decorative ? 'none' : 'separator'}
        accessible={!decorative}
        aria-orientation={decorative ? undefined : orientation}
        className={separatorVariants({ orientation, variant, className })}
        style={
          thickness !== undefined
            ? [orientation === 'horizontal' ? { height: thickness } : { width: thickness }, style]
            : style
        }
        {...props}
      />
    );
  }
);

Separator.displayName = 'Separator';

const styles = { flex: { flex: 1 } } as const;
