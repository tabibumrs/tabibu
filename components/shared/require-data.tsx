import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { MorphingContainer } from "@/components/ui/morphing-container";
import { FullScreenLoader } from "./full-screen-loader";

interface RequireDataProps<T> {
  data: T | null | undefined;
  children: (data: T) => ReactNode;
}

/**
 * Generic "resolve once loaded" wrapper — renders `children(data)` once
 * `data` is present, a FullScreenLoader otherwise, cross-fading between the
 * two via MorphingContainer instead of popping. For a section whose shell
 * (header, tab strip, etc.) can render before the data it actually needs
 * has resolved, so only that section's own content pane needs to wait
 * rather than blocking the whole screen — e.g. one tab's body inside a
 * `ScreenLayoutTabs`, where the tab strip should stay visible regardless.
 *
 * MorphingContainer sizes each Item off its own intrinsic content, measured
 * from an *unconstrained* absolute box — but both states here are meant to
 * fill whatever box the caller already gives this component (FullScreenLoader's
 * own `flex-1 w-full h-full`), which an unconstrained box can't resolve on
 * its own. So this measures that box itself (the outer `onLayout`, still
 * normally flowed) and hands the exact size down to both Items explicitly.
 */
export function RequireData<T>({ data, children }: RequireDataProps<T>) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  );

  function handleLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    setSize((prev) =>
      prev && prev.width === width && prev.height === height
        ? prev
        : { width, height },
    );
  }

  if (!size) {
    return (
      <View className="flex-1 w-full h-full" onLayout={handleLayout}>
        {data != null ? children(data) : <FullScreenLoader />}
      </View>
    );
  }

  return (
    <View className="flex-1 w-full h-full" onLayout={handleLayout}>
      <MorphingContainer
        value={data != null ? "data" : "loading"}
        animation="fade-in"
        className="p-0"
      >
        {/* No Glass in the loader, so it can unmount once hidden — otherwise
            its spinner keeps animating off-screen after the data arrives. */}
        <MorphingContainer.Item value="loading" unmountWhenHidden>
          <View style={size}>
            <FullScreenLoader />
          </View>
        </MorphingContainer.Item>
        <MorphingContainer.Item value="data">
          <View style={size}>{data != null ? children(data) : null}</View>
        </MorphingContainer.Item>
      </MorphingContainer>
    </View>
  );
}
