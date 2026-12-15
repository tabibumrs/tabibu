import React, { type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { cn } from "@/lib/utils";

/** Body height shared by the dashboard's side-by-side list cards
 * (appointments, notifications) — about five rows. */
export const LIST_CARD_BODY_HEIGHT = 320;

/** A titled dashboard card — one floating `rounded-3xl` surface with a
 * heading row (and optional trailing control) over its content. */
export function SectionCard({
  title,
  subtitle,
  trailing,
  children,
  className,
  bodyHeight,
}: {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Fixes the content area's height and scrolls what doesn't fit — keeps
   * side-by-side list cards the same size whatever their row counts. */
  bodyHeight?: number;
}) {
  return (
    <View
      className={cn(
        "gap-3 rounded-3xl bg-card p-4 border-continuous",
        className,
      )}
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-foreground">
            {title}
          </Text>
          {subtitle ? (
            <Text className="text-sm text-muted-foreground">{subtitle}</Text>
          ) : null}
        </View>
        {trailing}
      </View>
      {bodyHeight != null ? (
        <ScrollView
          style={{ height: bodyHeight }}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </View>
  );
}
