import { type ReactNode } from "react";
import { OverlayHost } from "./overlay-host";

/**
 * Web: the same document.body layer OverlayHost uses — above TrueSheet's
 * sheets, which portal into a container inside our own React tree (see
 * overlay-host.web.tsx for why a z-index alone can't win). Always mounted;
 * the layer itself never takes a click.
 */
export function TopLayer({ children }: { children: ReactNode }) {
  return <OverlayHost>{children}</OverlayHost>;
}
