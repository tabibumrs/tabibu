import { Text, View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated from "react-native-reanimated";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { usePressAnimation } from "@/components/ui/animate";
import { cn } from "@/lib/utils";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import type { UISettings } from "@/types/ui-settings";

type PreviewMode = UISettings["colorSchemePreference"];

interface ThemePreviewCardProps {
  mode: PreviewMode;
  label: string;
  active: boolean;
  onPress: () => void;
}

/** Neutral surfaces for what light/dark mode actually look like — fixed, not
 * theme tokens, since a "light mode" preview must render light even while the
 * app itself is in dark mode (and vice versa for "dark"). The user's actual
 * accent color is layered on top of these (see Hsl helpers below), so the
 * card still shows their real theme rather than a generic mockup. */
const LIGHT_CONTENT = {
  mainbg: "#ffffff",
  bg: "#FFFFFF",
  line: "#E4E4E9",
  chip: "#EDEDF1",
  border: "#E4E4E9",
};
const DARK_CONTENT = {
  mainbg: "#000000",
  bg: "#18181B",
  line: "#333338",
  chip: "#28282D",
  border: "#333338",
};

/** useThemeColor("primary") resolves global.css's modern `hsl(h s% l%)`
 * syntax, not hex — so alpha/lightness variants are built by parsing the
 * components rather than string-concatenating a hex suffix onto it. */
function parseHsl(hsl: string): { h: number; s: number; l: number } {
  const m = hsl.match(/hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/);
  return m
    ? { h: Number(m[1]), s: Number(m[2]), l: Number(m[3]) }
    : { h: 262, s: 83, l: 58 }; // brand violet fallback
}

function hsl(h: number, s: number, l: number, a = 1): string {
  return a < 1
    ? `hsl(${h} ${s}% ${l}% / ${a})`
    : `hsl(${h} ${s}% ${Math.max(0, Math.min(100, l))}%)`;
}

export function ThemePreviewCard({
  mode,
  label,
  active,
  onPress,
}: ThemePreviewCardProps) {
  const primaryColor = useThemeColor("primary");
  const borderColor = useThemeColor("border");
  const fgColor = useThemeColor("foreground");
  const mutedFgColor = useThemeColor("muted-foreground");
  const { animatedStyle, onPressIn, onPressOut } = usePressAnimation(0.97);
  const { md } = useBreakpoint();

  const { h, s, l } = parseHsl(primaryColor);
  const accent = {
    solid: primaryColor,
    tint: hsl(h, Math.min(s, 70), Math.min(l + 32, 94)),
    deep: hsl(h, s, Math.max(l - 26, 14)),
    glow: hsl(h, s, l, 0.35),
  };

  return (
    <HapticPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      className="flex-1 items-center gap-2"
    >
      <Animated.View style={[{ width: "100%" }, animatedStyle]}>
        <View
          className="w-full overflow-hidden rounded-2xl border-continuous"
          style={{
            aspectRatio: md ? 0.86 : 0.6,
            borderWidth: active ? 2 : 1,
            borderColor: active ? primaryColor : borderColor,
            boxShadow: active
              ? `0 6px 16px ${accent.glow}, 0 1px 2px rgba(0,0,0,0.06)`
              : "0 1px 2px rgba(0,0,0,0.04)",
          }}
        >
          <Mockup mode={mode} accent={accent} />
          {active ? (
            <View
              className="absolute right-2 top-2 h-5 w-5 items-center justify-center rounded-full"
              style={{ backgroundColor: primaryColor }}
            >
              <IconSymbol name="checkmark" size={11} color="#ffffff" />
            </View>
          ) : null}
        </View>
      </Animated.View>
      <Text
        className="text-sm"
        style={{
          color: active ? fgColor : mutedFgColor,
          fontWeight: active ? "600" : "400",
        }}
      >
        {label}
      </Text>
    </HapticPressable>
  );
}

interface Accent {
  solid: string;
  tint: string;
  deep: string;
  glow: string;
}

function Mockup({ mode, accent }: { mode: PreviewMode; accent: Accent }) {
  if (mode === "system") {
    return <SystemDevicePanel accent={accent} />;
  }
  return (
    <DevicePanel variant={mode === "dark" ? "dark" : "light"} accent={accent} />
  );
}

/** The mockup fills the whole card edge-to-edge — a colored header band
 * (using the user's actual accent color) over a content panel with a
 * matching accent pill + bullet, so the preview reads as "your app," not a
 * generic gray wireframe. */
function DevicePanel({
  variant,
  accent,
}: {
  variant: "light" | "dark";
  accent: Accent;
}) {
  const content = variant === "dark" ? DARK_CONTENT : LIGHT_CONTENT;
  const headerColors: [string, string] =
    variant === "dark"
      ? [accent.deep, accent.solid]
      : [accent.solid, "#ffffff"];
  const { md } = useBreakpoint();
  return (
    <View style={{ flex: 1 }}>
      <View className="flex-1 relative flex flex-col items-center justify-center">
        <LinearGradient
          colors={headerColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFillObject, styles.headerContent]}
        />
        <View
          className={cn(
            "h-full w-full flex flex-col items-center justify-center",
            md ? "p-4" : "p-2",
          )}
        >
          <View
            style={{ flex: 1, borderColor: content.border, borderWidth: 2 }}
            className="rounded-2xl w-full relative overflow-hidden"
          >
            <PanelContent variant={variant} accent={accent} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** System/Auto — one shared gradient frame and one shared bordered card (not
 * two independent half-width DevicePanels, which only gave each mode half
 * the room and read as cramped). The light content renders at full size as
 * the base layer; the dark content renders at full size too but clipped to
 * the right half via a double-width copy shifted flush against that half's
 * right edge, so both halves line up as one continuous layout. */
function SystemDevicePanel({ accent }: { accent: Accent }) {
  const headerColors: [string, string] = [accent.solid, accent.deep];
  const { md } = useBreakpoint();

  return (
    <View style={{ flex: 1 }}>
      <View className="flex-1 relative flex flex-col items-center justify-center">
        <LinearGradient
          colors={headerColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFillObject, styles.headerContent]}
        />
        <View
          className={cn(
            "h-full w-full flex flex-col items-center justify-center",
            md ? "p-4" : "p-2",
          )}
        >
          <View
            style={{
              flex: 1,
              borderColor: LIGHT_CONTENT.border,
              borderWidth: 2,
            }}
            className="rounded-2xl w-full relative overflow-hidden"
          >
            <PanelContent variant="light" accent={accent} />
            <View
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                width: "50%",
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  bottom: 0,
                  width: "200%",
                }}
              >
                <PanelContent variant="dark" accent={accent} />
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

/** The card's content — everything inside the bordered/rounded frame. Pulled
 * out of DevicePanel so System can composite two full-size copies (see
 * SystemDevicePanel) instead of squeezing two half-scale ones side by side. */
function PanelContent({
  variant,
  accent,
}: {
  variant: "light" | "dark";
  accent: Accent;
}) {
  const content = variant === "dark" ? DARK_CONTENT : LIGHT_CONTENT;
  const { md } = useBreakpoint();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: content.bg,
        padding: md ? 12 : 5,
        gap: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 4,
          marginTop: 2,
        }}
      >
        <View
          style={{
            flex: 0.5,
            height: 6,
            borderRadius: 3,
            backgroundColor: content.line,
          }}
        />
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 5,
            backgroundColor: accent.solid,
          }}
        />
      </View>
      <View
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: content.line,
        }}
      />
      <View
        className={cn(
          "flex flex-1 w-full  gap-3",
          md ? "pt-4 px-2 rounded-xl " : "pt-2 px-1 rounded-md",
        )}
        style={{ backgroundColor: content.mainbg }}
      >
        <View style={{ flexDirection: "row", gap: 4 }}>
          <View style={[styles.chip, { backgroundColor: content.chip }]} />
          <View style={[styles.chip, { backgroundColor: content.chip }]} />
          <View style={[styles.chip, { backgroundColor: content.chip }]} />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            marginTop: 2,
          }}
        >
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 5,
              backgroundColor: accent.solid,
            }}
          />
          <View
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: content.line,
            }}
          />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            marginTop: 2,
          }}
        >
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 5,
              backgroundColor: accent.tint,
            }}
          />
          <View className="flex flex-1 flex-row items-center gap-1 justify-center">
            <View
              style={{
                flex: 0.8,
                height: 6,
                borderRadius: 3,
                backgroundColor: content.line,
              }}
            />
            <View
              style={{
                flex: 1,
                height: 6,
                borderRadius: 3,
                backgroundColor: content.line,
              }}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContent: {
    padding: 8,
    justifyContent: "space-between",
    flexDirection: "row",
    zIndex: 0,
  },
  headerPill: {
    width: "42%",
    height: 6,
    borderRadius: 3,
    alignSelf: "flex-start",
  },
  headerDot: { width: 6, height: 6, borderRadius: 5 },
  chip: { flex: 1, aspectRatio: 1, minHeight: 20, borderRadius: 4 },
});
