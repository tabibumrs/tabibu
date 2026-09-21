import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { toast as sonnerToast } from "sonner";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { ToastCardContent } from "./toast-card-content";
import type { ToastCardProps } from "./types";

/** Web wraps the shared card with a close button floating outside the
 * top-right corner, hidden until hover (macOS Notification Center style).
 * Native needs no equivalent — it gets swipe-to-dismiss for free. */
export function ToastCard(props: ToastCardProps) {
  const [hovered, setHovered] = useState(false);
  const mutedColor = useThemeColor("muted-foreground");
  const fgColor = useThemeColor("foreground");

  // Re-invokes sonner's toast.custom for this same id (a same-id update —
  // see toast-shared.ts's `render`); reusing the same element type/position
  // lets React preserve ToastCardContent's `expanded` state. Must re-apply
  // the content->Infinity duration override on every re-invoke, or
  // `props.duration` would overwrite the library's Infinity with a finite
  // value and reawaken its auto-dismiss timer.
  function handleExpandedChange(expanded: boolean) {
    sonnerToast.custom(() => <ToastCard {...props} />, {
      id: props.id,
      duration: props.content ? Infinity : props.duration,
      dismissible: expanded ? false : props.dismissible,
    });
  }

  return (
    <View
      // @ts-expect-error — RNW-only hover events, not in the RN View type.
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={{ position: "relative" }}
    >
      <ToastCardContent
        {...props}
        onExpandedChange={handleExpandedChange}
        onRequestDismiss={() => sonnerToast.dismiss(props.id)}
      />
      {props.dismissible !== false ? (
        <Pressable
          onPress={() => sonnerToast.dismiss(props.id)}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          style={{
            position: "absolute",
            top: -8,
            right: -8,
            width: 22,
            height: 22,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: mutedColor,
            opacity: hovered ? 1 : 0,
          }}
        >
          <IconSymbol name={"xmark" as any} size={12} color={fgColor} />
        </Pressable>
      ) : null}
    </View>
  );
}
