import { createContext, useContext } from "react";

const InsideBottomSheetContext = createContext(false);

export const InsideBottomSheetProvider = InsideBottomSheetContext.Provider;

/**
 * True when rendered inside a BottomSheet (this module). DynamicForm reads
 * this to default its own `presentation` prop to "sheet" instead of
 * "screen" for a `select` field — a plain overlay Select measures its
 * trigger via `measureInWindow` and portals its options via the app root's
 * PortalHost, both of which assume the trigger and the portal share one
 * native window. TrueSheet presents in its own native window, so that
 * measurement and that portal disagree on where the trigger actually is —
 * `presentation="sheet"` sidesteps it entirely by stacking a second native
 * sheet instead of anchoring a cross-window overlay.
 */
export function useInsideBottomSheet(): boolean {
  return useContext(InsideBottomSheetContext);
}
