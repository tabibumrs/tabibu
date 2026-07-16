import React from "react";
import { Text } from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const labelVariants = cva("text-foreground", {
  variants: {
    variant: {
      // design.md §3 "Label / overline" — field labels, section overlines, table headers.
      overline:
        "text-xs font-semibold uppercase tracking-wider text-muted-foreground",
      // Plain inline label, no overline treatment — e.g. a checkbox/switch row caption.
      field: "text-sm font-medium text-foreground",
      // Small muted helper/caption text under a field or section.
      caption: "text-xs text-muted-foreground",
    },
  },
  defaultVariants: { variant: "overline" },
});

export interface LabelProps
  extends
    React.ComponentPropsWithoutRef<typeof Text>,
    VariantProps<typeof labelVariants> {
  className?: string;
}

export function Label({ variant, className, ...props }: LabelProps) {
  return (
    <Text className={cn(labelVariants({ variant }), className)} {...props} />
  );
}
