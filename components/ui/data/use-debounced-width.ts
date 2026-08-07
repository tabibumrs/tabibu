import { useCallback, useRef, useState } from "react";
import type { LayoutChangeEvent } from "react-native";

/** Debounced (one rAF) width measurement via onLayout — avoids resize
 * jitter re-triggering layout-dependent classification on every frame
 * during an animated resize (e.g. the sidebar pinning/unpinning). Shared by
 * DataRow (row width capacity math) and DataInfoCard (header action-cluster
 * capacity math) — same "measure the box, hand the number to
 * fitPrimaryActions" pattern both need. */
export function useDebouncedWidth(): [
  number | undefined,
  (e: LayoutChangeEvent) => void,
] {
  const [width, setWidth] = useState<number | undefined>(undefined);
  const raf = useRef<number | null>(null);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => setWidth(w));
  }, []);
  return [width, onLayout];
}
