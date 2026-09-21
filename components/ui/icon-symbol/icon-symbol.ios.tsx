import { SymbolView, SymbolViewProps, SymbolWeight } from 'expo-symbols';
import { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSpinAnimation } from '@/components/ui/animate';
import { parseIconName } from './parse-name';

// `name` alone drives animation — no separate trigger prop. Passing
// "spin.arrow.clockwise" spins immediately and indefinitely; the caller
// stops it by swapping back to the plain name on a later render. The verb
// prefix is stripped before reaching SymbolView. See parse-name.ts.
//
// expo-symbols' `name` can also be a per-platform object as of SDK 57 —
// this file only deals in plain SF Symbol strings, so pull just that branch.
type SFSymbolName = Extract<SymbolViewProps['name'], string>;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
  weight = 'regular',
  filled = false,
  strokeWidth: _strokeWidth,
}: {
  name: SFSymbolName;
  size?: number;
  color: string;
  style?: StyleProp<ViewStyle>;
  weight?: SymbolWeight;
  /** Renders `"<name>.fill"` — SF Symbols name filled variants consistently
   * enough to construct rather than needing a lookup table (unlike
   * icon-symbol.tsx's MaterialIcons fallback). A name with no `.fill`
   * variant silently renders nothing; `filled` is opt-in per call site. */
  filled?: boolean;
  /** Accepted for parity with icon-symbol.tsx; SF Symbols aren't
   * stroke-drawn, so there's nothing to apply it to — use `weight` instead. */
  strokeWidth?: number;
}) {
  const { verb, base } = parseIconName<SFSymbolName>(name);
  const spinStyle = useSpinAnimation(verb === 'spin');
  const resolvedName = (
    filled && !base.endsWith('.fill') ? `${base}.fill` : base
  ) as SFSymbolName;

  const icon = (
    <SymbolView
      weight={weight}
      tintColor={color}
      resizeMode="scaleAspectFit"
      name={resolvedName}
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
