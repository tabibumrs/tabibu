import { useEffect, useId, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedReaction,
} from "react-native-reanimated";
import { useUIStore } from "@/store/ui-store";
import { reportPullProgress } from "@/components/ui/morphing-activity-indicator/pull-progress";
import { useParallaxScrollView } from "@/components/ui/parallax-scroll-view";

interface ScreenLayoutContentProps {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * Drives the global morphing activity indicator while true. Unlike the
   * `screen-layout-tabs` version, there is no `RefreshControl` wired up
   * here to commit a pull gesture into this flag — `ScreenLayout`'s own
   * `ParallaxScrollView` doesn't expose one — so `refreshing` must be
   * toggled from elsewhere (e.g. a manual "Reload" action's loading state).
   */
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Label shown in the global morphing indicator while `refreshing` is
   * true. @default "Refreshing" */
  refreshLabel?: string;
}

/**
 * Content wrapper for a plain, non-tabbed `<ScreenLayout>` screen — the
 * counterpart to `screen-layout-tabs`'s `ScreenLayoutScrollView`, which
 * requires a `Tabs.Container` ancestor this layout never has.
 *
 * `ScreenLayout` already owns scrolling itself via `ParallaxScrollView`, so
 * this renders a plain `View` — not a ScrollView, that would double up with
 * the one `ParallaxScrollView` already renders — and reads scroll position
 * from `useParallaxScrollView()` — the non-Tabs equivalent of the other
 * version's `useCurrentTabScrollY()` — to drive the same pull-progress
 * reporting and refresh-indicator wiring.
 */
export function ScreenLayoutContent({
  children,
  contentStyle,
  refreshing,
  refreshLabel,
}: ScreenLayoutContentProps) {
  // Native RefreshControl renders underneath the collapsible header/floating
  // tab bar (see store/ui-store.ts's `operations` comment), so its own
  // spinner is invisible here — keep it wired for the real gesture, but
  // drive the global morphing-activity-indicator from the same flag instead.
  const operationId = useId();
  const showIndicator = useUIStore((s) => s.showRefreshOperation);
  const hideIndicator = useUIStore((s) => s.hideRefreshOperation);
  useEffect(() => {
    if (refreshing) showIndicator(operationId, refreshLabel);
    else hideIndicator(operationId);
  }, [refreshing, refreshLabel, operationId, showIndicator, hideIndicator]);
  useEffect(() => () => hideIndicator(operationId), [operationId, hideIndicator]);

  // Continuous half of the picture alongside refreshing above — see
  // pull-progress.ts. Reads the same scroll position ParallaxScrollView's
  // own onScroll already tracks (it owns the ScrollView here, so a second
  // listener isn't an option — same constraint as the Tabs version).
  const { scrollY } = useParallaxScrollView();
  useAnimatedReaction(
    () => scrollY.value,
    (y) => reportPullProgress(y),
  );

  return <Animated.View style={contentStyle}>{children}</Animated.View>;
}
