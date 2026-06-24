import React from "react";
import { View, Text } from "react-native";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

interface AvatarProps {
  given?: string;
  family?: string;
  size?: number;
  className?: string;
}

/** Initials avatar on a muted circle (design.md §7) until photo_url exists. */
export function Avatar({ given, family, size = 40, className }: AvatarProps) {
  return (
    <View
      className={cn(
        "items-center justify-center rounded-full bg-muted",
        className,
      )}
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      <Text
        className="font-semibold text-muted-foreground"
        style={{ fontSize: size * 0.36 }}
      >
        {initials(given, family)}
      </Text>
    </View>
  );
}
