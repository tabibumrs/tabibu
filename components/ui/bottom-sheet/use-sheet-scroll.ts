import type { LayoutChangeEvent } from "react-native";
import {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";

/** How close to the end still counts as "at the bottom", in points. */
const BOTTOM_THRESHOLD = 24;

/**
 * Tracks whether a sheet's body is scrolled to the bottom — or short enough
 * not to scroll at all, which counts as already there. Feeds SheetActions'
 * expand-the-primary behavior. Shared by bottom-sheet.tsx and its web twin.
 *
 * Starts `false` and only resolves once both the viewport and the content
 * have been measured, so a long sheet never flashes expanded on open.
 */
export function useSheetScroll() {
  const atBottom = useSharedValue(false);
  const offset = useSharedValue(0);
  const viewport = useSharedValue(0);
  const content = useSharedValue(0);

  const recompute = () => {
    "worklet";
    if (viewport.value === 0 || content.value === 0) return;
    atBottom.value =
      content.value <= viewport.value + 1 ||
      offset.value + viewport.value >= content.value - BOTTOM_THRESHOLD;
  };

  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y;
    viewport.value = event.layoutMeasurement.height;
    content.value = event.contentSize.height;
    recompute();
  });

  const onLayout = (event: LayoutChangeEvent) => {
    viewport.value = event.nativeEvent.layout.height;
    recompute();
  };

  const onContentSizeChange = (_width: number, height: number) => {
    content.value = height;
    recompute();
  };

  return { atBottom, onScroll, onLayout, onContentSizeChange };
}
