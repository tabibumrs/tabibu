import React from "react";
import {
  Pressable,
  Text,
  ActivityIndicator,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { useThemeColor } from "@/hooks/use-theme-color";
import { HapticPressable } from "@/components/ui/haptic-pressable";

const buttonVariants = cva(
  "flex-row items-center justify-center rounded-md min-h-12 min-w-12 border-continuous",
  {
    variants: {
      variant: {
        default: "bg-primary",
        secondary: "bg-secondary",
        outline: "border border-input bg-transparent",
        ghost: "bg-transparent",
        destructive: "bg-destructive",
        link: "bg-transparent",
      },
      size: {
        sm: "px-3 py-1.5 gap-1.5",
        md: "px-4 py-2.5 gap-2",
        lg: "px-6 py-3.5 gap-2.5",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  }
);

const buttonTextVariants = cva("text-center font-medium", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      secondary: "text-secondary-foreground",
      outline: "text-foreground",
      ghost: "text-foreground",
      destructive: "text-destructive-foreground",
      link: "text-primary underline",
    },
    size: { sm: "text-sm", md: "text-base", lg: "text-lg", icon: "text-sm" },
  },
  defaultVariants: { variant: "default", size: "md" },
});

export interface ButtonProps
  extends Omit<React.ComponentPropsWithoutRef<typeof Pressable>, "style">,
    VariantProps<typeof buttonVariants> {
  // Plain form only — HapticPressable (which this renders through) doesn't
  // accept Pressable's `(state) => style` callback form; see its own doc.
  style?: StyleProp<ViewStyle>;
  className?: string;
  textClassName?: string;
  children?: string;
  icon?: React.ReactNode;
  iconAfter?: React.ReactNode;
  loading?: boolean;
  /**
   * Opts this press into haptic feedback. Off by default — most Buttons
   * (Back, Cancel, Edit toggles) aren't consequential enough to earn one.
   * Set it on the press that actually matters: a sign-in/submit, a
   * destructive confirm — see haptic-pressable.tsx's own doc for the rule.
   */
  haptic?: boolean;
}

export function Button({ variant, size, className, textClassName, children, icon, iconAfter, loading, disabled, haptic, ...props }: ButtonProps) {
  const isDisabled = disabled || loading;

  // Matches buttonTextVariants' own per-variant foreground exactly, so the
  // spinner never mismatches the button's text color in dark mode — a
  // binary light/dark pick (rather than one per variant) left outline/
  // ghost/secondary's spinner hardcoded near-black even when their own
  // (theme-aware) text had already inverted to a light color there.
  const spinnerColor: Record<NonNullable<typeof variant>, string> = {
    default: useThemeColor("primary-foreground"),
    secondary: useThemeColor("secondary-foreground"),
    outline: useThemeColor("foreground"),
    ghost: useThemeColor("foreground"),
    destructive: useThemeColor("destructive-foreground"),
    link: useThemeColor("primary"),
  };

  return (
    <HapticPressable
      className={cn(buttonVariants({ variant, size }), isDisabled && "opacity-50", "active:opacity-80", className)}
      accessibilityRole="button"
      accessible={true}
      disabled={isDisabled}
      hapticsDisabled={!haptic}
      {...props}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={spinnerColor[variant ?? "default"]}
        />
      ) : icon ?? null}
      {children ? (
        <Text className={cn(buttonTextVariants({ variant, size }), textClassName)}>{children}</Text>
      ) : null}
      {!loading && iconAfter ? iconAfter : null}
    </HapticPressable>
  );
}
