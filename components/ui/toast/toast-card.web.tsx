import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { toast as sonnerToast } from "sonner";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { ToastCardContent } from "./toast-card-content";
import type { ToastCardProps } from "./types";

/**
 * Web wraps the shared card with a close button that floats just outside
 * the top-right corner, hidden until hover — matching macOS Notification
 * Center. Native needs no equivalent: it already gets swipe-to-dismiss for
 * free from sonner-native's own gesture handling (see toast.native.tsx's
 * doc comment).
 */
export function ToastCard(props: ToastCardProps) {
  const [hovered, setHovered] = useState(false);
  const mutedColor = useThemeColor("muted-foreground");
  const fgColor = useThemeColor("foreground");

  // Re-invokes sonner's own toast.custom for this same id — a normal
  // same-id update (see toast-shared.ts's `render` doc comment). Reusing
  // the exact same <ToastCard {...props}/> element type at the same tree
  // position is what lets React preserve ToastCardContent's own internal
  // `expanded` state across this self-triggered update, rather than
  // resetting it.
  //
  // Must explicitly re-apply the same content->Infinity duration override
  // toast.web.tsx's own `custom()` applies at creation — `props.duration`
  // here is the caller's real intended value (content toasts drive their
  // own setTimeout-based auto-dismiss in ToastCardContent instead of the
  // library's), so passing it straight through would explicitly overwrite
  // the library's currently-Infinity duration with a finite one on every
  // expand/collapse, reawakening its own auto-dismiss timer.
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
