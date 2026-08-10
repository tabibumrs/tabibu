import type { ReactNode } from "react";
import { FullScreenLoader } from "./full-screen-loader";

interface RequireDataProps<T> {
  data: T | null | undefined;
  children: (data: T) => ReactNode;
}

/**
 * Generic "resolve once loaded" wrapper — renders `children(data)` once
 * `data` is present, a FullScreenLoader otherwise. For a section whose
 * shell (header, tab strip, etc.) can render before the data it actually
 * needs has resolved, so only that section's own content pane needs to
 * wait rather than blocking the whole screen — e.g. one tab's body inside
 * a `ScreenLayoutTabs`, where the tab strip should stay visible regardless.
 */
export function RequireData<T>({ data, children }: RequireDataProps<T>) {
  return data != null ? children(data) : <FullScreenLoader />;
}
