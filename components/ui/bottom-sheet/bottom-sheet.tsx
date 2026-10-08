import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import {
  TrueSheet,
  type SheetDetent,
  BackgroundBlur,
} from "@lodev09/react-native-true-sheet";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { InsideBottomSheetProvider } from "./bottom-sheet-context";
import {
  SheetActions,
  SHEET_ACTIONS_CLEARANCE,
  type SheetAction,
} from "./sheet-actions";
import { useSheetScroll } from "./use-sheet-scroll";
import { useSheetBackground } from "./use-sheet-background";

export interface BottomSheetMethods {
  present: () => Promise<void>;
  dismiss: () => Promise<void>;
}

export interface SheetBackground {
  backgroundColor?: string;
  backgroundBlur?: BackgroundBlur;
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
  /**
   * `false` disables interactive dismissal (swipe-down, backdrop tap) at
   * the native level — TrueSheet's own `dismissible` prop — and swaps in a
   * glass X button, absolutely positioned top-left over `header`, as the
   * one remaining way to close the sheet. There's no cancellable
   * "about to dismiss" event on TrueSheet to intercept (see
   * useUnsavedChangesGuard's own doc comment for why), so this is the real
   * mechanism for guarding a sheet against an accidental swipe-away —
   * pair it with `onRequestClose` to run a confirm prompt before the X
   * itself dismisses. Defaults to `true` (normal swipe/backdrop dismissal,
   * no X button), matching TrueSheet's own default.
   */
  dismissable?: boolean;
  /**
   * Called when the `dismissable={false}` X button is pressed, in place of
   * dismissing immediately — the caller decides whether to prompt (e.g. via
   * useUnsavedChangesGuard's `requestDismiss`) and dismiss via its own
   * `sheetRef`. Omit to make the X a plain close button with no guard.
   * Meaningless (never rendered) when `dismissable` isn't `false`.
   */
  onRequestClose?: () => void;
}

/**
 * Native (iOS/Android) BottomSheet — a real native sheet via TrueSheet, not a
 * hand-rolled one. See bottom-sheet.web.tsx for the web twin (a genuinely
 * different API there: TrueSheetProvider/Radix-backed, `detached` is a
 * web-only prop).
 *
 * `anchor="right"` + `maxContentWidth` turn this into a right-edge side
 * sheet on wide/landscape layouts — TrueSheet's own responsive behavior
 * (https://sheet.lodev09.com/guides/side-sheets), ignored automatically on a
 * phone in portrait, so no breakpoint branching is needed here at all. This
 * replaces the old md+ Drawer branch entirely.
 *
 * Always `scrollable`, with `children` wrapped in a plain ScrollView —
 * matching https://sheet.lodev09.com/guides/scrolling — so every caller's
 * body scrolls correctly without each one remembering to bring its own
 * ScrollView. Keyboard handling needs nothing from us: TrueSheet's is
 * automatic (https://sheet.lodev09.com/guides/keyboard).
 *
 * Background comes from useSheetBackground (see its own doc comment) —
 * Liquid Glass on iOS when available, `system-material` blur when not, a
 * flat `card` surface on Android — live-tracking which detent this sheet
 * is currently sitting at (via `onDetentChange`), since the default
 * `["auto", 0.98]` spans both a small and a tall one in one instance.
 */
export const BottomSheet = forwardRef<BottomSheetMethods, BottomSheetProps>(
  function BottomSheet(
    {
      children,
      snapPoints = ["auto", 0.98],
      header,
      actions,
      onDismiss,
      dismissable = true,
      onRequestClose,
    },
    ref,
  ) {
    const { onDetentChange: handleDetentChange, ...background } =
      useSheetBackground();
    const foreground = useThemeColor("foreground");

    const sheetRef = useRef<TrueSheet>(null);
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
        // minHeight is unconditional, not `header ? undefined : 56` — this
        // View's own height is what TrueSheetHeaderViewNativeComponent
        // measures and sizes its native container to (see
        // TrueSheetHeaderView.mm/.kt: `headerViewDidChangeSize`), and a
        // child positioned via `position: absolute` doesn't contribute to
        // that measurement at all. Leaving this `undefined` whenever a real
        // `header` is passed let the button's own bounds (top:12 + 40 tall
        // = 52px) extend past a short header's actual measured height —
        // past the header's real native bounds, the tap never reaches our
        // Pressable; it lands on the sheet's own chrome/backdrop instead,
        // which is why the X looked pressable but silently did nothing.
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
        scrollable
        detached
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
        onDetentChange={handleDetentChange}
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
