import { SymbolView, SymbolViewProps, SymbolWeight } from 'expo-symbols';
import { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSpinAnimation } from '@/components/ui/animate';
import { parseIconName } from './parse-name';

/**
 * `name` alone drives animation — no separate trigger prop. Passing
 * "spin.arrow.clockwise" spins immediately and indefinitely; the caller
 * stops it by swapping the name back to the plain "arrow.clockwise" on its
 * next render. The verb prefix is stripped before reaching SymbolView,
 * which only knows real SF Symbol names. See parse-name.ts and
 * useSpinAnimation's own doc comments.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
  weight = 'regular',
}: {
  name: SymbolViewProps['name'];
  size?: number;
  color: string;
  style?: StyleProp<ViewStyle>;
  weight?: SymbolWeight;
}) {
  const { verb, base } = parseIconName<SymbolViewProps['name']>(name);
  const spinStyle = useSpinAnimation(verb === 'spin');

  const icon = (
    <SymbolView
      weight={weight}
      tintColor={color}
      resizeMode="scaleAspectFit"
      name={base}
      style={[
        {
          width: size,
          height: size,
        },
        style,
      ]}
    />
  );

  if (verb === 'spin') {
    return (
      <Animated.View style={[{ width: size, height: size }, spinStyle]}>
        {icon}
      </Animated.View>
    );
  }
  return icon;
}
