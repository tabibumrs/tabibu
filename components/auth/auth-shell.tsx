import { useMemo, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingScrollView } from "@/components/ui/keyboard-avoiding-scroll-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useThemeMode } from "@/hooks/use-theme";
import { hsl, parseHsl } from "@/lib/color";
import { cn } from "@/lib/utils";
import { Image } from "expo-image";
import bgDesktop from "@/assets/images/bg-desktop.png";
import tabibuWhite from "@/assets/images/tabibu-white.png";

export interface AuthShellProps {
  /** Heading above the form, e.g. "Welcome back". */
  title: string;
  subtitle: string;
  /** Wide layout only — the gradient panel's headline and sub-line. */
  panelTitle: string;
  panelSubtitle: string;
  /** Wide layout only — numbered onboarding steps on the gradient panel,
   * the first `activeStep` highlighted (sign-up's "1 · Create your account"). */
  steps?: string[];
  activeStep?: number;
  children: ReactNode;
  /** Below the form — the "Already have an account? Log in" line. */
  footer?: ReactNode;
}

const FORM_MAX_WIDTH = 400;

/**
 * AuthShell — the frame both auth screens share.
 *
 * Wide: two columns. A floating, rounded gradient panel on the left carries
 * the brand (mark, headline, optional onboarding steps); the form sits
 * centred on the right. Phone: the same gradient fills the top of the
 * screen and fades into the background, with the mark and heading on it
 * and the form below. The gradient is `useDeepGradientColors` — the same
 * deep primary-hue recipe as the person screen, so the app's two
 * "identity" surfaces read as one family.
 */
export function AuthShell({
  title,
  subtitle,
  panelTitle,
  panelSubtitle,
  steps,
  activeStep = 0,
  children,
  footer,
}: AuthShellProps) {
  const insets = useSafeAreaInsets();
  const { md } = useBreakpoint();
  // Pure white in light mode — the `background` token is the inner screens'
  // shell grey, which reads dull behind a sign-in form. Dark mode keeps the
  // theme's own background.
  const { mode } = useThemeMode();
  const themeBackground = useThemeColor("background");
  const backgroundColor = mode === "light" ? "#FFFFFF" : themeBackground;
  const primary = useThemeColor("primary");
  const gradient = useMountGradient(primary, mode, backgroundColor);

  const form = (
    <View
      className="w-full self-center gap-4"
      style={{ maxWidth: FORM_MAX_WIDTH }}
    >
      {children}
      {footer ? <View className="items-center">{footer}</View> : null}
    </View>
  );

  if (md) {
    return (
      <View
        className="flex-1 flex-row gap-4 p-4"
        style={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
          backgroundColor,
        }}
      >
        <View className="flex-1 overflow-hidden rounded-3xl border-continuous">
          <Image
            source={bgDesktop}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          {/* Darkens the image's lower half so the white copy and steps on
              it stay legible whatever the artwork does there. */}
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.55)"]}
            locations={[0.35, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View className="flex-1 items-center justify-end gap-8 px-10 pb-16">
            <View className="items-center gap-4">
              <BrandMark />
              <Text className="text-center text-4xl font-bold tracking-tight text-white">
                {panelTitle}
              </Text>
              <Text className="max-w-85 text-center text-base text-white/70">
                {panelSubtitle}
              </Text>
            </View>
            {steps?.length ? (
              <View className="w-full gap-2.5" style={{ maxWidth: 320 }}>
                {steps.map((step, i) => (
                  <Step
                    key={step}
                    index={i + 1}
                    label={step}
                    active={i === activeStep}
                  />
                ))}
              </View>
            ) : null}
          </View>
        </View>

        <KeyboardAvoidingScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 24,
            paddingVertical: 32,
          }}
        >
          <View
            className="mb-8 w-full self-center items-center gap-2"
            style={{ maxWidth: FORM_MAX_WIDTH }}
          >
            <Text className="text-center text-3xl font-bold tracking-tight text-foreground">
              {title}
            </Text>
            <Text className="text-center text-base text-muted-foreground">
              {subtitle}
            </Text>
          </View>
          {form}
        </KeyboardAvoidingScrollView>
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor }}>
      <KeyboardAvoidingScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View style={{ paddingTop: insets.top }}>
          {/* Fades into the screen's own background, so the form below sits
              on the normal surface in either theme. */}
          <LinearGradient
            colors={gradient}
            locations={[0, 0.45, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: insets.top + 340,
            }}
          />
          <View className="items-center gap-3 px-6 pb-10 pt-14">
            <BrandMark />
            <Text className="mt-4 text-center text-3xl font-bold tracking-tight text-white">
              {title}
            </Text>
            <Text className="text-center text-base text-white/75">
              {subtitle}
            </Text>
          </View>
        </View>
        <View className="px-6">{form}</View>
      </KeyboardAvoidingScrollView>
    </View>
  );
}

/**
 * The phone header's three-stop fade: a bright tint of the theme's primary
 * hue, a deeper one, then the screen's own background — so it follows the
 * accent theme instead of a fixed purple, and never shows a seam where the
 * form starts. Lightness/saturation steps match the original hand-picked
 * purples (#B97AEE → #8A69B5 light / #4A1A87 dark).
 */
function useMountGradient(
  primary: string,
  mode: "light" | "dark",
  background: string,
): [string, string, string] {
  return useMemo(() => {
    const { h, s } = parseHsl(primary);
    const top = hsl(h, Math.min(s, 77), 71);
    const middle =
      mode === "light"
        ? hsl(h, Math.min(s, 34), 56)
        : hsl(h, Math.min(s, 68), 32);
    return [top, middle, background];
  }, [primary, mode, background]);
}

function BrandMark() {
  return (
    <View className="flex-row items-center">
      <Image source={tabibuWhite} style={{ height: 50, width: 50 }} />
      <Text className="text-xl font-semibold text-white">Tabibu</Text>
    </View>
  );
}

function Step({
  index,
  label,
  active,
}: {
  index: number;
  label: string;
  active: boolean;
}) {
  return (
    <View
      className={cn(
        "h-12 flex-row items-center gap-3 rounded-2xl px-4 border-continuous",
        active ? "bg-white" : "bg-white/10",
      )}
    >
      <View
        className={cn(
          "h-6 w-6 items-center justify-center rounded-full",
          active ? "bg-black" : "bg-white/15",
        )}
      >
        <Text
          className={cn(
            "text-xs font-semibold",
            active ? "text-white" : "text-white/80",
          )}
        >
          {index}
        </Text>
      </View>
      <Text
        className={cn(
          "text-sm font-medium",
          active ? "text-black" : "text-white/80",
        )}
      >
        {label}
      </Text>
    </View>
  );
}
