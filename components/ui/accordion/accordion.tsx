import React from "react";
import { View, Pressable, Platform } from "react-native";
import * as AccordionPrimitive from "@rn-primitives/accordion";
import Animated from "react-native-reanimated";
import { entering, exiting } from "../animate";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/utils";

const isWeb = Platform.OS === "web";

/** Access the expanded state of the enclosing AccordionItem from any child component. */
export const useAccordionItem = AccordionPrimitive.useItemContext;

export interface AccordionProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  defaultValue?: string;
  children?: React.ReactNode;
  type?: "single" | "multiple";
}

export function Accordion({
  className,
  defaultValue,
  children,
  type = "single",
  ...props
}: AccordionProps) {
  // Own the value state so the primitive always receives a defined value on web.
  // Passing defaultValue and letting the primitive manage state causes the
  // Radix web layer to flip value between undefined and a string, which triggers
  // "changing from uncontrolled to controlled" warnings.
  const [single, setSingle] = React.useState<string>(defaultValue ?? "");
  const [multi, setMulti] = React.useState<string[]>(
    defaultValue ? [defaultValue] : [],
  );

  if (type === "multiple") {
    return (
      <AccordionPrimitive.Root
        type="multiple"
        value={multi}
        onValueChange={setMulti}
        asChild
      >
        <View className={cn("", className)} {...props}>
          {children}
        </View>
      </AccordionPrimitive.Root>
    );
  }

  return (
    // collapsible allows clicking the open trigger to close it (Radix default is false).
    <AccordionPrimitive.Root
      type="single"
      collapsible
      value={single}
      onValueChange={(v) => setSingle(v ?? "")}
      asChild
    >
      <View className={cn("", className)} {...props}>
        {children}
      </View>
    </AccordionPrimitive.Root>
  );
}

export interface AccordionItemProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  value: string;
  /**
   * Trigger content. Accepts any ReactNode — including a component that calls
   * `useAccordionItem()` to read `isExpanded` and swap icons/labels accordingly.
   */
  trigger?: React.ReactNode;
  /** Extra className applied to the trigger Pressable. */
  triggerClassName?: string;
  /** Extra className applied to the content wrapper View. */
  contentClassName?: string;
  children?: React.ReactNode;
  showBottomBorder?: boolean;
  iconPosition?: "left" | "right";
}

/** Reads the enclosing item's expanded state via context — must be rendered
 * as a descendant of AccordionPrimitive.Item (i.e. from inside AccordionItem's
 * own returned tree), not called directly in AccordionItem's function body,
 * which runs before that Provider exists. */
function AccordionChevron({
  iconPosition,
}: {
  iconPosition?: "left" | "right";
}) {
  const { isExpanded } = useAccordionItem();
  const color = useThemeColor("muted-foreground");
  return (
    <IconSymbol
      name={isExpanded ? "chevron.down" : "chevron.right"}
      size={14}
      color={color}
      style={iconPosition === "left" && { marginRight: 8 }}
    />
  );
}

export function AccordionItem({
  value,
  trigger,
  triggerClassName,
  contentClassName,
  className,
  children,
  showBottomBorder = true,
  iconPosition = "right",
  ...props
}: AccordionItemProps) {
  return (
    <AccordionPrimitive.Item value={value} asChild>
      <View
        className={cn(showBottomBorder && "border-b border-border", className)}
        {...props}
      >
        <AccordionPrimitive.Trigger asChild>
          <Pressable
            className={cn(
              "flex-row items-center justify-between py-4 min-h-12",
              triggerClassName,
            )}
            accessible={true}
            accessibilityRole="button"
          >
            {iconPosition === "left" && (
              <AccordionChevron iconPosition="left" />
            )}
            {trigger}
            {iconPosition === "right" && (
              <AccordionChevron iconPosition="right" />
            )}
          </Pressable>
        </AccordionPrimitive.Trigger>
        <AccordionPrimitive.Content>
          <Animated.View
            entering={entering.fadeInDown}
            exiting={exiting.fadeOutUp}
          >
            <View className={cn("pb-4 ", contentClassName)}>{children}</View>
          </Animated.View>
        </AccordionPrimitive.Content>
      </View>
    </AccordionPrimitive.Item>
  );
}
