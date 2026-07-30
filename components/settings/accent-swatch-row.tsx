import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { usePressAnimation } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { UISettings } from "@/types/ui-settings";

type AccentTheme = UISettings["accentTheme"];

export interface AccentOption {
  id: AccentTheme;
  color: string;
  label: string;
}

interface AccentSwatchRowProps {
  options: AccentOption[];
  value: AccentTheme;
  onChange: (id: AccentTheme) => void;
}

export function AccentSwatchRow({
  options,
  value,
  onChange,
}: AccentSwatchRowProps) {
  return (
    <View className="flex-row justify-around">
      {options.map((option) => (
        <AccentSwatch
          key={option.id}
          option={option}
          active={option.id === value}
          onPress={() => onChange(option.id)}
        />
      ))}
    </View>
  );
}

function AccentSwatch({
  option,
  active,
  onPress,
}: {
  option: AccentOption;
  active: boolean;
  onPress: () => void;
}) {
  const mutedFgColor = useThemeColor("muted-foreground");
  const { animatedStyle, onPressIn, onPressOut } = usePressAnimation(0.9);

  return (
    <HapticPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={option.label}
      className="items-center gap-2"
    >
      <Animated.View
        style={[
          {
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: option.color,
            alignItems: "center",
            justifyContent: "center",
            boxShadow: active
              ? `0 0 0 3px ${option.color}33, 0 4px 10px ${option.color}4D`
              : undefined,
          },
          animatedStyle,
        ]}
      >
        {active ? (
          <IconSymbol name="checkmark" size={18} color="#ffffff" />
        ) : null}
      </Animated.View>
      <Text
        style={{
          fontSize: 12,
          color: active ? option.color : mutedFgColor,
          fontWeight: active ? "600" : "400",
        }}
      >
        {option.label}
      </Text>
    </HapticPressable>
  );
}
