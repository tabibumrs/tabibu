import React, { useEffect, useState } from "react";
import {
  Text,
  StyleSheet,
  Pressable,
  NativeSyntheticEvent,
  TextLayoutEventData,
  View,
} from "react-native";
import { Canvas, Fill, Shader, Skia } from "@shopify/react-native-skia";
import Animated, {
  useDerivedValue,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  runOnJS,
} from "react-native-reanimated";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { IconSymbol } from "@/components/ui/icon-symbol/icon-symbol";
import { MASK_CORNER_RADIUS } from "./constants";
import type { MaskedTextProps } from "./types";
import { styles } from "./styles";
import { duration } from "@/components/ui/animate";

const particleMaskSource = Skia.RuntimeEffect.Make(`
  uniform float time;
  uniform float2 resolution;
  uniform float cornerRadius;
  uniform float seed;
  uniform float particleCount;
  uniform float3 bgColorRGB;
  uniform float3 particleColorRGB;

  float hash(float n) {
    return fract(sin(n) * 43758.5453123);
  }

  float roundedRectSDF(float2 p, float2 halfSize, float r) {
    float2 d = abs(p) - halfSize + r;
    return length(max(d, 0.0)) - r;
  }

  half4 main(float2 coord) {
    float2 center = resolution * 0.5;
    float sdf = roundedRectSDF(coord - center, center, cornerRadius);

    if (sdf > 0.0) {
      return half4(0.0, 0.0, 0.0, 0.0);
    }

    half4 bgColor = half4(bgColorRGB, 1.0);

    float dotAccum = 0.0;

    for (int i = 0; i < 400; i++) {
      if (float(i) >= particleCount) break;
      float fi = float(i);

      float seed1 = hash(fi * 1.234 + 0.537 + seed);
      float seed2 = hash(fi * 5.678 + 0.214 + seed);
      float seed3 = hash(fi * 3.456 + 0.129 + seed);
      float seed4 = hash(fi * 7.891 + 0.643 + seed);
      float seed5 = hash(fi * 2.345 + 0.876 + seed);
      float seed6 = hash(fi * 4.567 + 0.321 + seed);
      float seed7 = hash(fi * 6.789 + 0.456 + seed);

      float radius = 0.4 + seed3 * 0.8;

      float2 startPos = float2(seed1 * resolution.x, seed2 * resolution.y);

      float freqX = 0.3 + seed4 * 0.8;
      float freqY = 0.3 + seed5 * 0.8;
      float phaseX = seed6 * 6.283185;
      float phaseY = seed7 * 6.283185;
      float ampX = 8.0 + seed4 * 16.0;
      float ampY = 6.0 + seed5 * 12.0;

      float2 offset = float2(
        sin(time * freqX + phaseX) * ampX + cos(time * freqY * 0.7 + phaseY) * ampX * 0.5,
        cos(time * freqY + phaseY) * ampY + sin(time * freqX * 0.6 + phaseX) * ampY * 0.5
      );

      float2 pos = startPos + offset;
      pos = mod(pos, resolution);
      pos = pos + resolution;
      pos = mod(pos, resolution);

      float dist = length(coord - pos);

      dotAccum += smoothstep(radius, radius * 0.6, dist);
    }

    dotAccum = clamp(dotAccum, 0.0, 1.0);

    half4 result = mix(bgColor, half4(particleColorRGB, 1.0), dotAccum * 0.9);
    return result;
  }
`)!;

interface LineInfo {
  x: number;
  y: number;
  width: number;
  height: number;
}

const LINE_HEIGHT_INSET = 6;
const PARTICLES_PER_PIXEL = 1.2;

const LineMask: React.FC<{
  line: LineInfo;
  index: number;
  revealed: boolean;
  onFadeComplete: () => void;
  isDark: boolean;
}> = ({ line, index, revealed, onFadeComplete, isDark }) => {
  const time = useSharedValue(0);
  const opacity = useSharedValue(1);

  const maskLeft = line.x;
  const maskWidth = line.width;
  const maskHeight = Math.max(line.height - LINE_HEIGHT_INSET, 4);
  const maskTop = line.y + (line.height - maskHeight) / 2;

  useEffect(() => {
    time.value = withRepeat(
      withTiming(10000, { duration: 10000 * 1000, easing: Easing.linear }),
      -1,
      false,
    );
    return () => {
      time.value = 0;
    };
  }, []);

  useEffect(() => {
    if (revealed) {
      opacity.value = withTiming(0, { duration: duration.slow }, (finished) => {
        if (finished) {
          runOnJS(onFadeComplete)();
        }
      });
    } else {
      opacity.value = withTiming(1, { duration: duration.slow });
    }
  }, [revealed]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const pCount = Math.min(Math.round(maskWidth * PARTICLES_PER_PIXEL), 400);

  // TODO: replace bgColorRGB with your finalized surface/card background color
  // in both dark and light variants once the design is settled.
  const bgColorRGB = isDark
    ? [0.109, 0.109, 0.109] // dark mode background
    : [0.94, 0.94, 0.94]; // light mode background — update to match your design

  const particleColorRGB = isDark
    ? [0.85, 0.85, 0.85] // light particles on dark bg
    : [0.08, 0.08, 0.08]; // dark particles on light bg

  const uniforms = useDerivedValue(() => ({
    time: time.value,
    resolution: [maskWidth, maskHeight],
    cornerRadius: MASK_CORNER_RADIUS,
    seed: (index + 1) * 100.0,
    particleCount: pCount,
    bgColorRGB,
    particleColorRGB,
  }));

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: maskLeft,
          top: maskTop,
        },
        animatedStyle,
      ]}
    >
      <Canvas style={{ width: maskWidth, height: maskHeight }}>
        <Fill>
          <Shader source={particleMaskSource} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </Animated.View>
  );
};

export const MaskedText: React.FC<MaskedTextProps> = ({
  children,
  style,
  lightColor,
  darkColor,
  type = "default",
  showToggle = false,
  toggle = false,
}) => {
  const [lines, setLines] = useState<LineInfo[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [masksVisible, setMasksVisible] = useState(true);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const color = useThemeColor("foreground", { light: lightColor, dark: darkColor });
  const iconColor = useThemeColor("muted-foreground");

  const handleTextLayout = (
    event: NativeSyntheticEvent<TextLayoutEventData>,
  ) => {
    const measured = event.nativeEvent.lines.map((line) => ({
      x: line.x,
      y: line.y,
      width: line.width,
      height: line.height,
    }));
    setLines(measured);
  };

  const onTogglePress = () => {
    setRevealed((r) => !r);
    setMasksVisible((v) => (revealed ? true : v));
  };

  const handlePress = () => {
    if (toggle) {
      onTogglePress();
      return;
    }
    setRevealed(false);
  };

  const handleFadeComplete = () => {
    setMasksVisible(false);
  };
  return (
    <View style={styles.wrapper}>
      <Pressable
        style={[styles.container, { borderRadius: MASK_CORNER_RADIUS }]}
        onPress={handlePress}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={
          showToggle ? undefined : revealed ? "Hide text" : "Reveal text"
        }
      >
        <Text
          style={[
            style,
            !revealed && styles.hiddenText,
            { color },
            type === "default" ? styles.default : undefined,
            type === "title" ? styles.title : undefined,
            type === "defaultSemiBold" ? styles.defaultSemiBold : undefined,
            type === "subtitle" ? styles.subtitle : undefined,
            type === "link" ? styles.link : undefined,
          ]}
          onTextLayout={handleTextLayout}
        >
          {children}
        </Text>
        {masksVisible &&
          lines.map((line, index) => (
            <LineMask
              key={index}
              line={line}
              index={index}
              revealed={revealed}
              onFadeComplete={handleFadeComplete}
              isDark={isDark}
            />
          ))}
      </Pressable>
      {showToggle && (
        <Pressable
          style={styles.toggleButton}
          onPress={onTogglePress}
          accessibilityRole="button"
          accessibilityLabel={revealed ? "Hide text" : "Reveal text"}
        >
          <IconSymbol
            name={revealed ? "eye.slash" : "eye.fill"}
            size={18}
            color={iconColor as string}
          />
        </Pressable>
      )}
    </View>
  );
};
