import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { springs } from "@/components/ui/animate";
import { styles } from "@/components/ui/linear-tab/styles";
import type { ExpandedMenuItemProps } from "@/components/ui/linear-tab/types";

const ExpandedMenuItems: React.FC<ExpandedMenuItemProps> = ({
  item,
  index,
  animationProgress,
  isSelected,
  onPress,
  activeColor,
  inactiveColor,
}) => {
  // Each row waits its turn: the later the index, the later in the shared
  // progress value its own 0→1 window starts, producing the stagger.
  const animatedStyle = useAnimatedStyle(() => {
    const startThreshold = 0.4;

    const staggerDelay = index * 0.05;
    const itemStartThreshold = startThreshold + staggerDelay;
    const itemEndThreshold = Math.min(itemStartThreshold + 0.3, 1);

    const itemProgress = interpolate(
      animationProgress.value,
      [itemStartThreshold, itemEndThreshold],
      [0, 1],
      Extrapolation.CLAMP,
    );

    const opacity = interpolate(
      itemProgress,
      [0, 0.5, 1],
      [0, 0.8, 1],
      Extrapolation.CLAMP,
    );

    const translateY = withSpring(
      interpolate(itemProgress, [0, 1], [40, 0], Extrapolation.CLAMP),
      springs.snappy,
    );

    const scale = withSpring(
      interpolate(
        itemProgress,
        [0, 0.8, 1],
        [0.7, 1.02, 1],
        Extrapolation.CLAMP,
      ),
      springs.snappy,
    );

    // Only hit-testable once the menu is substantially open, so a
    // half-finished expansion can't be tapped through.
    const isInteractive = animationProgress.value > 0.7;

    return {
      opacity,
      transform: [{ translateY }, { scale }],
      pointerEvents: isInteractive ? "auto" : "none",
    };
  });

  const animatedSelectionStyle = useAnimatedStyle(() => {
    const scale = isSelected ? 1 : 0.95;
    const opacity = isSelected ? 0.15 : 0;

    return {
      opacity,
      transform: [{ scale: withSpring(scale, springs.snappy) }],
    };
  });

  return (
    <Animated.View style={animatedStyle}>
      <HapticPressable
        onPress={onPress}
        style={styles.menuItem}
        accessibilityRole="button"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: isSelected }}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFillObject,
            styles.menuItemBackground,
            { backgroundColor: activeColor },
            animatedSelectionStyle,
          ]}
        />

        <View style={styles.menuIconContainer}>
          <IconSymbol
            name={item.icon as any}
            size={22}
            color={isSelected ? activeColor : inactiveColor}
          />
        </View>

        <Text
          style={[
            styles.menuLabel,
            { color: isSelected ? activeColor : inactiveColor },
          ]}
          numberOfLines={2}
        >
          {item.label}
        </Text>
      </HapticPressable>
    </Animated.View>
  );
};

export { ExpandedMenuItems };
