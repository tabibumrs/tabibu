import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

export interface AvatarProps {
  given?: string;
  family?: string;
  size?: number;
  className?: string;
  /** Attempts to load this as the avatar image, confirmed via expo-image's
   * own `onLoad` before it replaces the fallback — no flash of a broken
   * image if the URL 404s or the network fails, `onError` just keeps the
   * fallback showing. Unset skips loading entirely, fallback shows immediately. */
  photoUrl?: string;
}

/** Initials avatar on a muted circle (design.md §7), swapping to `photoUrl`
 * once it's confirmed loadable. */
export function Avatar({
  given,
  family,
  size = 40,
  className,
  photoUrl,
}: AvatarProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  // A reused Avatar instance (e.g. after editing a patient's photo) needs
  // its own load state reset — a new photoUrl isn't guaranteed to load any
  // faster or slower than the last one.
  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [photoUrl]);

  const showImage = !!photoUrl && !failed;

  return (
    <View
      className={cn(
        "items-center justify-center overflow-hidden rounded-full bg-muted",
        className,
      )}
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      {!showImage || !loaded ? (
        <Text
          className="text-muted-foreground"
          style={{ fontSize: size * 0.36 }}
        >
          {initials(given, family)}
        </Text>
      ) : null}
      {showImage ? (
        <Image
          source={{ uri: photoUrl }}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : null}
    </View>
  );
}
