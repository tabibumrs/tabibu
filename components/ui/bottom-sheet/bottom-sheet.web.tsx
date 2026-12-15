import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import Animated from "react-native-reanimated";
import { TrueSheet, type SheetDetent } from "@lodev09/react-native-true-sheet";
import { SheetHeaderChrome, type SheetMenuItem } from "./sheet-header-chrome";
import { useSheetBackground } from "./use-sheet-background";
import { InsideBottomSheetProvider } from "./bottom-sheet-context";
import {
  SheetActions,
  SHEET_ACTIONS_CLEARANCE,
  type SheetAction,
} from "./sheet-actions";
import { useSheetScroll } from "./use-sheet-scroll";
import { useLazyContent } from "./use-lazy-sheet";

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
  /** Centred title in the sheet's top bar, between the X and the menu. */
  title?: string;
  /**
   * Secondary actions, behind a glass ellipsis in the top-right corner —
   * opened as the platform's own menu (SwiftUI on iOS, Compose on Android,
   * the styled panel on web). For verbs that don't earn a footer action.
   */
  menu?: SheetMenuItem[];
  /** Back chevron in the top-left slot, for a sheet that steps through its
   * own content — the sheet stays open; the caller decides what "back" is. */
  onBack?: () => void;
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
      title,
      menu,
      onBack,
    },
    ref,
  ) {
    const sheetRef = useRef<TrueSheet>(null);
    const lazy = useLazyContent(sheetRef);
    // Web never has a live detent to track (no Liquid Glass to switch away
    // from), so this platform never wires onDetentChange at all — the
    // background hook's non-iOS branch already resolves directly from the
    // theme's card color on every render.
    const { onDetentChange: _onDetentChange, ...background } =
      useSheetBackground();
    const scroll = useSheetScroll();
    const hasActions = !!actions?.length;

    useImperativeHandle(
      ref,
      () => ({
        present: lazy.present,
        dismiss: () => sheetRef.current?.dismiss() ?? Promise.resolve(),
      }),
      [lazy.present],
    );

    function handleClosePress() {
      if (onRequestClose) {
        onRequestClose();
        return;
      }
      void sheetRef.current?.dismiss();
    }

    const resolvedHeader = (
      <SheetHeaderChrome
        header={header}
        title={title}
        showClose={dismissable === false}
        onClose={handleClosePress}
        onBack={onBack}
        menu={menu}
      />
    );

    // No shell at all until present() is called — see useLazyContent. A
    // mounted TrueSheet allocates a native view controller and is held in the
    // library's own (strong) native view registry, so a screen that merely
    // *has* a sheet — every ScreenLayoutTabs screen's filter sheet, pushed
    // again on every detail screen — used to pin one per push.
    if (!lazy.active) return null;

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
        onDidDismiss={() => {
          lazy.onDidDismiss();
          onDismiss?.();
        }}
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
