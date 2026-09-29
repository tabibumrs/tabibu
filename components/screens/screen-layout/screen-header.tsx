import type { ViewStyle } from "react-native";
import type { AnimatedStyle } from "react-native-reanimated";
import { useParallaxScrollView } from "@/components/ui/parallax-scroll-view/context";
import { ScreenHeaderGradient } from "./screen-header-gradient";
import { ScreenHeaderRow } from "./screen-header-row";
import type { ScreenLayoutConfig } from "@/types/screen-layout";

interface ScreenHeaderProps {
  config: ScreenLayoutConfig;
  cardsAreaHeight: number;
  onSearchChange?: (q: string) => void;
  style?: AnimatedStyle<ViewStyle>;
}

export function ScreenHeader({
  config,
  cardsAreaHeight,
  onSearchChange,
  style,
}: ScreenHeaderProps) {
  const { progress } = useParallaxScrollView();
  return (
    <>
      <ScreenHeaderGradient backgroundColor={config.backgroundColor} />
      <ScreenHeaderRow
        config={config}
        collapse={progress}
        collapseRange={[0, 1]}
        cardsAreaHeight={cardsAreaHeight}
        onSearchChange={onSearchChange}
        style={style}
        animateHeight
      />
    </>
  );
}
