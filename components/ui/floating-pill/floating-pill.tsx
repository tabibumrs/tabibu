import { type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { Glass } from "@/components/ui/glass";
import { useExpandPill } from "@/components/ui/linear-tab";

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
 * Generic "pill that grows in place into a panel" primitive, extracted from
 * floating-tab-bar's overflow menu so other callers can drive their own
 * collapsed/expanded content via render props instead of duplicating the
 * gesture/height-interpolation wiring. Collapsed and expanded content are
 * mutually exclusive (never stacked) — `renderExpanded` gets an explicit
 * `close` so a blanket toggle surface doesn't swallow taps on its controls.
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
          accessibilityLabel={accessibilityLabel}
        >
          {/* Glass wraps the content (not a backdrop fill) so the platform's
              native GlassView tracks drags/taps landing on it — same
              pattern as fab.tsx. */}
          <Glass
            interactive
            radius={expanded ? EXPANDED_RADIUS : COLLAPSED_RADIUS}
            fallbackClassName="bg-card border border-border"
            className="flex-1"
            style={StyleSheet.absoluteFill}
          >
            <View style={styles.content}>
              {expanded ? renderExpanded({ close }) : renderCollapsed({ toggle })}
            </View>
          </Glass>
        </Animated.View>
      </GestureDetector>
    </>
  );
}

const styles = StyleSheet.create({
  pill: { overflow: "hidden" },
  // justifyContent centers vertically instead of flex: 1, since a flex:1
  // child in an auto-width ancestor can get sized to near-zero on web
  // (wrapping its text) — a bug Yoga on native doesn't have.
  content: { flex: 1, justifyContent: "center" },
  measurer: { position: "absolute", opacity: 0, left: 0, top: 0 },
});
