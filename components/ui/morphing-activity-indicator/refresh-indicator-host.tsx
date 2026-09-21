/**
 * RefreshIndicatorHost — mounted once at the app root, immediately before
 * `<Toaster/>` so it paints on top (render order is stacking order, same as
 * `GlobalFormSheetHost`/`AlertHost`). See `store/ui-store.ts`'s comment on
 * `operations` for why this must live here rather than in each scroll view.
 *
 * Always mounted, never gated on `operations.length` — its presence scrubs
 * continuously with `pull-progress.ts`'s `pullProgress`, which starts
 * moving as soon as a pull begins, well before any operation registers.
 */
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUIStore } from "@/store/ui-store";
import { MorphingActivityIndicator } from "./morphing-activity-indicator";

export function RefreshIndicatorHost() {
  const TOP_GAP = 80;
  const operations = useUIStore((s) => s.operations);
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { alignItems: "center" }]}
    >
      <View style={{ position: "absolute", top: insets.top + TOP_GAP }}>
        <MorphingActivityIndicator
          labels={operations.map((op) => op.label)}
          active={operations.length > 0}
        />
      </View>
    </View>
  );
}
