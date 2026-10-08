import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { TrueSheet, type SheetDetent } from "@lodev09/react-native-true-sheet";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useSheetBackground } from "./use-sheet-background";
import { InsideBottomSheetProvider } from "./bottom-sheet-context";
import {
  SheetActions,
  SHEET_ACTIONS_CLEARANCE,
  type SheetAction,
} from "./sheet-actions";
import { useSheetScroll } from "./use-sheet-scroll";

export interface BottomSheetMethods {
  present: () => Promise<void>;
  dismiss: () => Promise<void>;
}

export interface BottomSheetProps {
  children?: ReactNode;
  snapPoints?: SheetDetent[];
  header?: ReactElement;
  /**
   * Footer actions, rendered as a floating glass pill (SheetActions) — never
   * free-form footer JSX. Mark one `primary` to have it expand once the
   * sheet is scrolled to the bottom.
   */
  actions?: SheetAction[];
  onDismiss?: () => void;
  /** See bottom-sheet.tsx's own doc comment — same meaning here. */
  dismissable?: boolean;
  /** See bottom-sheet.tsx's own doc comment — same meaning here. */
  onRequestClose?: () => void;
}

/**
 * Web twin of ./bottom-sheet.tsx. Same TrueSheet package, genuinely
 * different API on this platform (https://sheet.lodev09.com/guides/web):
 * ref-based present()/dismiss() still work the same as native, but there's
 * no Liquid Glass or `backgroundBlur` here (both iOS-only) — a flat `card`
 * surface instead, via useSheetBackground's own `!IsIOS` branch. `detached`/
 * `detachedOffset` are real props only on this platform, so the floating
 * (not edge-attached) look has to be requested explicitly here instead of
 * following from Liquid Glass the way it does on iOS.
 *
 * `anchor="right"` + `maxContentWidth` give the same right-edge side-sheet
 * behavior on wide layouts as native (ignored on a narrow/portrait
 * viewport), and `scrollable` + wrapping `children` in a ScrollView is the
 * same scrolling-content handling too.
 */
export const BottomSheet = forwardRef<BottomSheetMethods, BottomSheetProps>(
  function BottomSheet(
    {
      children,
      snapPoints = [0.98],
      header,
      actions,
      onDismiss,
      dismissable = true,
      onRequestClose,
    },
    ref,
  ) {
    const sheetRef = useRef<TrueSheet>(null);
    // Web never has a live detent to track (no Liquid Glass to switch away
    // from), so this platform never wires onDetentChange at all — the
    // background hook's non-iOS branch already resolves directly from the
    // theme's card color on every render.
    const { onDetentChange: _onDetentChange, ...background } =
      useSheetBackground();
    const foreground = useThemeColor("foreground");
    const scroll = useSheetScroll();
    const hasActions = !!actions?.length;

    useImperativeHandle(
      ref,
      () => ({
        present: () => sheetRef.current?.present() ?? Promise.resolve(),
        dismiss: () => sheetRef.current?.dismiss() ?? Promise.resolve(),
      }),
      [],
    );

    function handleClosePress() {
      if (onRequestClose) {
        onRequestClose();
        return;
      }
      void sheetRef.current?.dismiss();
    }

    const resolvedHeader =
      dismissable === false ? (
        // See bottom-sheet.tsx's own comment on this exact line — unconditional
        // minHeight so the button's own bounds never extend past this
        // wrapper's measured height, regardless of whether/how tall `header` is.
        <View style={{ minHeight: 56 }}>
          {header}
          <View
            pointerEvents="box-none"
            style={{ position: "absolute", top: 12, left: 16, zIndex: 10 }}
          >
            <HapticPressable
              glass
              interactive
              radius={20}
              onPress={handleClosePress}
              style={{
                width: 40,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconSymbol name="xmark" size={16} color={foreground} />
            </HapticPressable>
          </View>
        </View>
      ) : (
        header
      );

    return (
      <TrueSheet
        ref={sheetRef}
        detents={snapPoints}
        anchor="right"
        maxContentWidth={400}
        detached
        scrollable
        dismissible={dismissable}
        grabber={dismissable}
        header={resolvedHeader}
        footer={
          hasActions ? (
            <SheetActions actions={actions!} atBottom={scroll.atBottom} />
          ) : undefined
        }
        {...background}
        onDidDismiss={onDismiss}
      >
        <InsideBottomSheetProvider value={true}>
          <Animated.ScrollView
            showsVerticalScrollIndicator={false}
            onScroll={scroll.onScroll}
            scrollEventThrottle={16}
            onLayout={scroll.onLayout}
            onContentSizeChange={scroll.onContentSizeChange}
            contentContainerStyle={
              hasActions
                ? { paddingBottom: SHEET_ACTIONS_CLEARANCE }
                : undefined
            }
          >
            {children}
          </Animated.ScrollView>
        </InsideBottomSheetProvider>
      </TrueSheet>
    );
  },
);
