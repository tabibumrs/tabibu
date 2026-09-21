import { useCallback, useEffect, useId } from "react";
import {
  RefreshControl,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { FlashList, type FlashListProps } from "@shopify/flash-list";
import { useUIStore } from "@/store/ui-store";
import { reportPullProgress } from "@/components/ui/morphing-activity-indicator/pull-progress";

/**
 * DataFlashList — a plain wrapper around `@shopify/flash-list`'s
 * `FlashList`, with none of `ScreenLayoutFlashList`'s screen-shell padding/
 * header integration. Use this when a list lives *inside* a tab alongside
 * sibling content (e.g. a summary card above it); use
 * `ScreenLayoutFlashList` when the list *is* the whole tab. Also usable
 * nested/non-scrolling via `scrollEnabled={false}`, same as `Grid` inside
 * `DataRow`'s accordion sections.
 */
export type DataFlashListProps<T> = FlashListProps<T> & {
  /** Label shown in the global morphing indicator while `refreshing` is
   * true. @default "Refreshing" */
  refreshLabel?: string;
  padding?: number;
};

export function DataFlashList<T>({
  refreshLabel,
  onScroll,
  scrollEventThrottle = 16,
  padding = 0,
  ...props
}: DataFlashListProps<T>) {
  // FlashList's own RefreshControl renders underneath the screen's floating
  // tab bar/header, which always paint over it — so its spinner is kept
  // invisible (via a `refreshControl` override) and the real gesture/
  // onRefresh instead drives morphing-activity-indicator's global,
  // unobscured spinner off the same `refreshing` flag.
  const { refreshing, onRefresh } = props;
  const operationId = useId();
  const showIndicator = useUIStore((s) => s.showRefreshOperation);
  const hideIndicator = useUIStore((s) => s.hideRefreshOperation);
  useEffect(() => {
    if (refreshing) showIndicator(operationId, refreshLabel);
    else hideIndicator(operationId);
  }, [refreshing, refreshLabel, operationId, showIndicator, hideIndicator]);
  useEffect(
    () => () => hideIndicator(operationId),
    [operationId, hideIndicator],
  );

  // `reportPullProgress` is a 'worklet' function, but calling it here from
  // plain JS just runs it as ordinary JS (the directive only makes it
  // *callable* from a worklet context) — composed with, not replacing, any
  // caller-supplied onScroll.
  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (onRefresh) reportPullProgress(event.nativeEvent.contentOffset.y);
      onScroll?.(event);
    },
    [onRefresh, onScroll],
  );

  return (
    <FlashList
      {...props}
      onScroll={handleScroll}
      scrollEventThrottle={scrollEventThrottle}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor="transparent"
            colors={["transparent"]}
            style={{ backgroundColor: "transparent" }}
          />
        ) : undefined
      }
      contentContainerStyle={{
        padding: padding,
      }}
    />
  );
}
