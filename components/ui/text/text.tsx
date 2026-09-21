import { Children, forwardRef, type ReactElement, type ReactNode } from 'react';
import { Text as RNText, type Text as RNTextType, type TextProps as RNTextProps } from 'react-native';
import { tv, type VariantProps } from 'tailwind-variants';
import { useDirection } from '@/hooks/use-direction';

const textVariants = tv({
  base: 'text-foreground',
  variants: {
    size: {
      xs: 'text-xs',
      sm: 'text-sm',
      base: 'text-base',
      lg: 'text-lg',
      xl: 'text-xl',
      '2xl': 'text-2xl',
      '3xl': 'text-3xl',
    },
    weight: {
      normal: 'font-normal',
      medium: 'font-medium',
      semibold: 'font-semibold',
      bold: 'font-bold',
    },
    muted: {
      true: 'text-muted-foreground',
    },
  },
  defaultVariants: {
    size: 'base',
    weight: 'normal',
  },
});

export interface TextProps extends RNTextProps, VariantProps<typeof textVariants> {
  className?: string;
}

export const Text = forwardRef<RNTextType, TextProps>(
  ({ className, size, weight, muted, style, ...props }, ref) => {
    // `direction` is a layout property; RN resolves text alignment from the
    // global `I18nManager.isRTL` instead, so a local `<Direction dir="rtl">`
    // mirrors layout but leaves text left-aligned unless `writingDirection`
    // is set explicitly here too. Only direction, not `textAlign`, which
    // stays whatever the caller set.
    const direction = useDirection();

    return (
      <RNText
        ref={ref}
        className={textVariants({ size, weight, muted, className })}
        style={[{ writingDirection: direction }, style]}
        {...props}
      />
    );
  }
);

Text.displayName = 'Text';

/**
 * Wraps bare string/number children in `<Text>` so they can live inside a
 * plain View/Pressable — RN won't render a string outside `<Text>`. Checked
 * per child (not `typeof children === 'string'`) because children mixing an
 * icon and text arrive as an array. `render` lets a caller dress the text in
 * its own style instead of the plain default.
 */
export function textChildren(
  children: ReactNode,
  render: (text: string | number) => ReactElement = (text) => <Text>{text}</Text>
): ReactNode {
  return Children.map(children, (child) =>
    typeof child === 'string' || typeof child === 'number' ? render(child) : child
  );
}
