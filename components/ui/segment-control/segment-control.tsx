import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { duration, easing } from "@/components/ui/animate";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { SegmentControlItem, SegmentControlProps } from "./types";
import { isLiquidGlassAvailable } from "expo-glass-effect";

/**
 * SegmentControl — a hand-rolled, drag-to-select icon row (no native
 * segmented-control primitive renders icons on any platform this app
 * targets, and the real native package that does needs a custom dev client,
 * which this project isn't on yet — see components/ui/segment-control's own
 * plan notes). A Gesture.Pan over the whole row (not one per icon) glides
 * the sliding highlight across segments as you drag, the same way a native
 * segmented control's selection follows your finger.
 *
 * A plain tap is NOT just a short drag here: Pan's `.onEnd` only fires for a
 * gesture that reached the ACTIVE state, which `activeOffsetX` deliberately
 * delays until the touch has moved past the threshold — a quick tap that
 * never crosses it goes straight to FAILED and `.onEnd` never runs at all.
 * So taps are handled by a separate Gesture.Tap, raced against the pan
 * (`Gesture.Race`) — whichever actually matches the touch shape wins.
 *
 * The highlight moves in discrete per-segment jumps (Math.floor of the
 * touch position), each animated with `withTiming` rather than tracking the
 * raw finger position pixel-for-pixel — matching how a real segmented
 * control's capsule snaps between segments rather than continuously
 * following the touch.
 */
export function SegmentControl({
  items,
  selectedId,
  activeColor,
  inactiveColor,
  iconSize = 24,
}: SegmentControlProps) {
  const [rowWidth, setRowWidth] = useState(0);
  const segmentWidth = items.length > 0 ? rowWidth / items.length : 0;
  const selectedIndex = items.findIndex((item) => item.id === selectedId);
  const isGlass = isLiquidGlassAvailable();

  // targetIndex is the last committed discrete stop (plain int, compared
  // against on every pointer-move so a new withTiming isn't restarted for
  // every pixel moved within the same segment); liveIndex is what the pill's
  // position actually animates from/to.
  const targetIndex = useSharedValue(Math.max(selectedIndex, 0));
  const liveIndex = useSharedValue(Math.max(selectedIndex, 0));

  // Keeps the pill in sync when selectedId changes from outside this
  // gesture (e.g. the overflow menu navigated elsewhere).
  useEffect(() => {
    if (selectedIndex < 0) return;
    targetIndex.value = selectedIndex;
    liveIndex.value = withTiming(selectedIndex, {
      duration: duration.fast,
      easing: easing.spring,
    });
  }, [selectedIndex, targetIndex, liveIndex]);

  const commit = useCallback(
    (index: number) => {
      items[index]?.onSelect();
    },
    [items],
  );

  const indexAt = (x: number) => {
    "worklet";
    if (segmentWidth <= 0) return targetIndex.value;
    return Math.min(
      Math.max(Math.floor(x / segmentWidth), 0),
      items.length - 1,
    );
  };

  const moveTo = (index: number) => {
    "worklet";
    if (index === targetIndex.value) return;
    targetIndex.value = index;
    liveIndex.value = withTiming(index, {
      duration: duration.fast,
      easing: easing.spring,
    });
  };

  // Both handlers end the same way: resolve the segment under the touch,
  // animate the pill to it, and commit. Shared here so Pan (drag-release)
  // and Tap (a plain press) can't drift out of sync with each other.
  const selectAt = (x: number) => {
    "worklet";
    const index = indexAt(x);
    moveTo(index);
    scheduleOnRN(commit, index);
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-10, 10])
    .onUpdate((event) => {
      moveTo(indexAt(event.x));
    })
    .onEnd((event) => {
      selectAt(event.x);
    });

  const tapGesture = Gesture.Tap().onEnd((event) => {
    selectAt(event.x);
  });

  const rowGesture = Gesture.Race(panGesture, tapGesture);

  const pillStyle = useAnimatedStyle(() => ({
    width: segmentWidth,
    opacity: selectedIndex >= 0 ? (isGlass ? 0.5 : 1) : 0,
    transform: [{ translateX: liveIndex.value * segmentWidth }],
  }));

  return (
    <GestureDetector gesture={rowGesture}>
      <View
        onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
        style={{ flexDirection: "row", flex: 1, alignSelf: "stretch" }}
      >
        {rowWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            className="absolute inset-y-0 rounded-full bg-background"
            style={pillStyle}
          />
        )}
        {items.map((item) => (
          <Segment
            key={item.id}
            item={item}
            selected={item.id === selectedId}
            activeColor={activeColor}
            inactiveColor={inactiveColor}
            iconSize={iconSize}
          />
        ))}
      </View>
    </GestureDetector>
  );
}

function Segment({
  item,
  selected,
  activeColor,
  inactiveColor,
  iconSize,
}: {
  item: SegmentControlItem;
  selected: boolean;
  activeColor: string;
  inactiveColor: string;
  iconSize: number;
}) {
  return (
    <View
      style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected }}
    >
      <IconSymbol
        name={item.icon as any}
        size={iconSize}
        color={selected ? activeColor : inactiveColor}
      />
    </View>
  );
}
