import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { View } from "react-native";

/**
 * Web: portals `children` to a node appended directly to `document.body` —
 * bypassing React's own tree entirely, not just raising a z-index.
 *
 * TrueSheetProvider's web sheets (@lodev09/react-native-true-sheet) aren't
 * real `document.body` children either: they're portalled (via a vaul
 * `Drawer.Portal`) into a container appended to an anchor div that
 * TrueSheetProvider itself renders deep inside our own React tree — a
 * sibling of `{children}`, not of `<body>`. A plain `zIndex` on our own
 * side was tried first and didn't reliably win — something along that
 * ancestor chain evidently creates its own stacking context, which traps a
 * nested z-index no matter how large. Appending a real DOM node to
 * `document.body` sidesteps that: it's a later sibling of our entire React
 * root, at the true top-level stacking context, so plain DOM order decides
 * it. (RN's own web `Modal` is no use here — it's an always-mounted
 * full-screen div that swallows every click.)
 */
export function OverlayHost({ children }: { children: ReactNode }) {
  const [node] = useState(() => {
    const el = document.createElement("div");
    el.style.position = "fixed";
    el.style.inset = "0";
    el.style.pointerEvents = "none";
    return el;
  });

  useEffect(() => {
    document.body.appendChild(node);
    return () => {
      document.body.removeChild(node);
    };
  }, [node]);

  return createPortal(
    // `box-none`: this layer itself never blocks a click — only whatever a
    // portaled child (a backdrop, a panel) explicitly renders does.
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      {children}
    </View>,
    node,
  );
}
