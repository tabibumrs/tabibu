import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { ScrollView } from "react-native";
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetFooter,
  BottomSheetBackdrop,
  type BottomSheetFooterProps,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { Drawer, DrawerContent } from "@/components/ui/drawer";

export interface BottomSheetMethods {
  present: () => void;
  dismiss: () => void;
}

export interface BottomSheetProps {
  children?: ReactNode;
  snapPoints?: (string | number)[];
  header?: ReactElement;
  footer?: ReactElement;
  onDismiss?: () => void;
  /** Bottom-sheet-only (mobile) — has no equivalent in the md+ Drawer path. */
  enablePanDownToClose?: boolean;
}

export const BottomSheet = forwardRef<BottomSheetMethods, BottomSheetProps>(
  function BottomSheet(
    {
      children,
      snapPoints = ["90%"],
      header,
      footer,
      onDismiss,
      enablePanDownToClose = true,
    },
    ref,
  ) {
    const { md } = useBreakpoint();
    const sheetRef = useRef<BottomSheetModal>(null);
    // Track whether the sheet is currently presented and who closed it.
    // Guards against the gorhom double-fire loop:
    //   swipe-dismiss → onDismiss → state update → dismiss() → onDismiss again
    const isPresentedRef = useRef(false);
    const closedByGestureRef = useRef(false);
    const insets = useSafeAreaInsets();

    // md+ only — Drawer is a plain controlled `open` boolean, no gesture
    // double-fire hazard to guard against like the bottom sheet above.
    const [drawerOpen, setDrawerOpen] = useState(false);
    const closeDrawer = useCallback(() => {
      setDrawerOpen(false);
      onDismiss?.();
    }, [onDismiss]);

    const colorScheme = useColorScheme();
    const bgColor = colorScheme === "dark" ? "#09090b" : "#ffffff";

    useImperativeHandle(
      ref,
      () => ({
        present() {
          if (md) {
            setDrawerOpen(true);
            return;
          }
          closedByGestureRef.current = false;
          isPresentedRef.current = true;
          sheetRef.current?.present();
        },
        dismiss() {
          if (md) {
            closeDrawer();
            return;
          }
          // Skip if the gesture already closed it — prevents re-entering gorhom's
          // dismiss path and firing onDismiss (and therefore onClose) a second time.
          if (isPresentedRef.current && !closedByGestureRef.current) {
            sheetRef.current?.dismiss();
          }
        },
      }),
      [md, closeDrawer],
    );

    // Called by gorhom after every dismissal — swipe OR programmatic.
    // We only propagate it as "user closed" when the gesture initiated it.
    const handleDismiss = useCallback(() => {
      const fromGesture = !isPresentedRef.current || closedByGestureRef.current;
      isPresentedRef.current = false;
      closedByGestureRef.current = false;
      if (fromGesture) {
        onDismiss?.();
      }
    }, [onDismiss]);

    const renderBackdrop = useCallback(
      (props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop
          {...props}
          disappearsOnIndex={-1}
          appearsOnIndex={0}
        />
      ),
      [],
    );

    const renderFooter = useCallback(
      (props: BottomSheetFooterProps) => (
        <BottomSheetFooter
          {...props}
          style={{
            paddingBottom: insets.bottom + 12,
            backgroundColor: bgColor,
          }}
        >
          {footer}
        </BottomSheetFooter>
      ),
      [footer],
    );

    // md+: a side Drawer reads better than a sheet sliding up from the
    // bottom of a wide screen — same header/scrollable-body/footer slots,
    // just laid out in a fixed-width side panel instead.
    if (md) {
      return (
        <Drawer
          open={drawerOpen}
          onOpenChange={(v) => (v ? setDrawerOpen(true) : closeDrawer())}
          side="right"
          width={420}
        >
          <DrawerContent className="flex-1 gap-0 p-0">
            {header}
            <ScrollView
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
            {footer}
          </DrawerContent>
        </Drawer>
      );
    }

    return (
      <BottomSheetModal
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        onDismiss={handleDismiss}
        enablePanDownToClose={enablePanDownToClose}
        backdropComponent={renderBackdrop}
        footerComponent={footer ? renderFooter : undefined}
        handleIndicatorStyle={{
          backgroundColor: colorScheme === "dark" ? "#52525b" : "#d4d4d8",
        }}
        backgroundStyle={{
          backgroundColor: bgColor,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }}
      >
        {header}
        <BottomSheetScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);
