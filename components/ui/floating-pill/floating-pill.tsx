import { type ReactNode } from "react";
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { useExpandPill } from "@/components/ui/linear-tab";
import { usePlatform } from "@/hooks/use-platform";

const COLLAPSED_HEIGHT = 40;
const COLLAPSED_RADIUS = 20;
const EXPANDED_RADIUS = 24;
/** Only used for the very first frame, before the hidden measurer's
 * onLayout reports renderCollapsed's real intrinsic width. */
const FALLBACK_COLLAPSED_WIDTH = 120;

export interface FloatingPillProps {
  renderCollapsed: (props: { toggle: () => void }) => ReactNode;
  renderExpanded: (props: { close: () => void }) => ReactNode;
  /** Content beyond this scrolls internally. */
  expandedMaxHeight?: number;
  /** Fixed width while expanded. The collapsed width is never a prop — it's
   * measured from renderCollapsed's own intrinsic content size instead, so
   * a collapsed pill is never wider than what it needs to say. */
  expandedWidth?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * Generic "pill that grows in place into a panel" primitive — the same
 * flick-to-expand mechanics components/ui/floating-tab-bar/mobile-bar.tsx
 * uses for its own overflow menu, extracted so any caller (e.g.
 * components/forms/draft-inbox/) can drive its own collapsed/expanded
 * content through render props instead of duplicating the gesture and
 * height-interpolation wiring. Collapsed and expanded content are mutually
 * exclusive (only one is ever mounted at a time) rather than stacked —
 * `renderExpanded` gets an explicit `close`, so a blanket tap-to-toggle
 * surface never swallows taps on the expanded content's own controls.
 */
export function FloatingPill({
  renderCollapsed,
  renderExpanded,
  expandedMaxHeight = 400,
  expandedWidth = 320,
  style,
  accessibilityLabel,
}: FloatingPillProps) {
  const { progress, expanded, setExpanded, toggle, panGesture } =
    useExpandPill();
  const { isAndroid } = usePlatform();
  const collapsedWidth = useSharedValue(FALLBACK_COLLAPSED_WIDTH);

  const pillStyle = useAnimatedStyle(() => ({
    height: interpolate(
      progress.value,
      [0, 1],
      [COLLAPSED_HEIGHT, expandedMaxHeight],
    ),
    width: interpolate(
      progress.value,
      [0, 1],
      [collapsedWidth.value, expandedWidth],
    ),
    borderRadius: interpolate(
      progress.value,
      [0, 1],
      [COLLAPSED_RADIUS, EXPANDED_RADIUS],
    ),
  }));

  const close = () => setExpanded(false);

  return (
    <>
      {/* Off-flow and invisible — exists only so its onLayout can report
       * renderCollapsed's true intrinsic width. The visible pill below
       * can't self-measure since its own width is the animated value this
       * feeds (see collapsedWidth above). */}
      <View
        style={styles.measurer}
        pointerEvents="none"
        onLayout={(e) => {
          collapsedWidth.value = e.nativeEvent.layout.width;
        }}
      >
        {renderCollapsed({ toggle })}
      </View>
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[styles.pill, pillStyle, style]}
          className="border border-border"
          accessibilityLabel={accessibilityLabel}
        >
          <AdaptiveView
            style={StyleSheet.absoluteFillObject}
            blurIntensity={80}
            activate={!isAndroid}
            className="bg-card"
            glassEffect="regular"
            opacity={1}
          />
          <View style={styles.content}>
            {expanded ? renderExpanded({ close }) : renderCollapsed({ toggle })}
          </View>
        </Animated.View>
      </GestureDetector>
    </>
  );
}

const styles = StyleSheet.create({
  pill: { overflow: "hidden" },
  // justifyContent centers content vertically so renderCollapsed's own
  // node doesn't need flex: 1 for that — on web, a flex: 1 (flex-basis: 0%)
  // child inside an auto-width ancestor (the measurer below, or this pill
  // pre-measurement) can get sized down to near-zero and wrap its text,
  // which Yoga on native never does. Content just sizes to itself instead.
  content: { flex: 1, justifyContent: "center" },
  measurer: { position: "absolute", opacity: 0, left: 0, top: 0 },
});
