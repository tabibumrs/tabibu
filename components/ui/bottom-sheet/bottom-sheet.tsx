import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { ScrollView } from "react-native";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { Drawer } from "@/components/ui/drawer";
import {
  BottomSheet as PanelBottomSheet,
  type BottomSheetProps as PanelBottomSheetProps,
} from "./panelui-bottom-sheet";

export interface BottomSheetMethods {
  present: () => void;
  dismiss: () => void;
}

export interface BottomSheetProps {
  children?: ReactNode;
  /** Percentage strings ("60%") — the same shape every current caller
   * passes — or a bare number, treated as a pixel height. Converted to
   * PanelUI's snapPoints shape internally (see toPanelSnapPoints). */
  snapPoints?: (string | number)[];
  header?: ReactElement;
  footer?: ReactElement;
  onDismiss?: () => void;
  /** Confine the drag gesture to the grabber handle instead of the whole
   * sheet, so content stays a plain scrollable surface. Off by default
   * (whole sheet drags via scroll-vs-drag handoff); turn on if that
   * handoff proves unreliable against the body's own scrolling. */
  dragHandleOnly?: boolean;
}

/** "60%" -> { fraction: 0.6 }; a bare number -> { height: n } (pixels) — no
 * current caller passes one, but the previous (gorhom-backed) prop type
 * allowed it, so it's kept for parity. */
function toPanelSnapPoints(
  points: (string | number)[] | undefined,
): NonNullable<PanelBottomSheetProps["snapPoints"]> | undefined {
  if (!points || points.length === 0) return undefined;
  return points.map((p) =>
    typeof p === "string" && p.endsWith("%")
      ? { fraction: parseFloat(p) / 100 }
      : { height: typeof p === "string" ? parseFloat(p) : p },
  );
}

/** The root `snapPoints` prop only reaches PanelBottomSheet's native branch,
 * not the styled/JS one this wrapper uses — that one needs its own
 * `Content.detents`, without which the sheet falls back to `size="auto"`
 * (content-sized, no scroll clamping, one rest position). Converts the same
 * percentages to the fractions `detents` expects. */
function toDetents(
  points: (string | number)[] | undefined,
): number[] | undefined {
  const fractions = points
    ?.filter((p): p is string => typeof p === "string" && p.endsWith("%"))
    .map((p) => parseFloat(p) / 100);
  // No current caller passes a bare pixel height (see toPanelSnapPoints'
  // own note) — dropped rather than guessed at, since Content.detents needs
  // a fraction of screen height, not a fixed pixel count.
  return fractions && fractions.length > 0 ? fractions : undefined;
}

export const BottomSheet = forwardRef<BottomSheetMethods, BottomSheetProps>(
  function BottomSheet(
    {
      children,
      snapPoints = ["90%"],
      header,
      footer,
      onDismiss,
      dragHandleOnly = false,
    },
    ref,
  ) {
    const { md } = useBreakpoint();
    // Keyed on the joined values, not `snapPoints` itself — callers passing
    // an inline array literal produce a new reference every render, which
    // made Content.detents look "changed" and re-run the open/rest effect,
    // snapping the sheet back to its first detent on every keystroke.
    const snapPointsKey = snapPoints.join("|");
    const resolvedSnapPoints = useMemo(
      () => toPanelSnapPoints(snapPoints),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [snapPointsKey],
    );
    const resolvedDetents = useMemo(
      () => toDetents(snapPoints),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [snapPointsKey],
    );
    const [isPresented, setIsPresented] = useState(false);
    // onOpenChange(false) fires both for user-initiated closes and our own
    // dismiss() call; forward onDismiss only for the former, matching the
    // contract callers already rely on.
    const dismissingProgrammaticallyRef = useRef(false);

    // md+ only — Drawer is a plain controlled `open` boolean, no
    // programmatic-vs-gesture double-fire hazard to guard against like the
    // bottom sheet above.
    const [drawerOpen, setDrawerOpen] = useState(false);
    const closeDrawer = useCallback(() => {
      setDrawerOpen(false);
      onDismiss?.();
    }, [onDismiss]);

    useImperativeHandle(
      ref,
      () => ({
        present() {
          if (md) {
            setDrawerOpen(true);
            return;
          }
          setIsPresented(true);
        },
        dismiss() {
          if (md) {
            closeDrawer();
            return;
          }
          dismissingProgrammaticallyRef.current = true;
          setIsPresented(false);
        },
      }),
      [md, closeDrawer],
    );

    const handleOpenChange = useCallback(
      (open: boolean) => {
        setIsPresented(open);
        if (open) return;
        const programmatic = dismissingProgrammaticallyRef.current;
        dismissingProgrammaticallyRef.current = false;
        if (!programmatic) {
          onDismiss?.();
        }
      },
      [onDismiss],
    );

    // md+: a side Drawer reads better than a sheet sliding up from the
    // bottom of a wide screen — same header/scrollable-body/footer slots,
    // just laid out in a fixed-width side panel instead.
    if (md) {
      return (
        <Drawer
          open={drawerOpen}
          onOpenChange={(v) => (v ? setDrawerOpen(true) : closeDrawer())}
        >
          <Drawer.Content side="end" size="lg" className="flex-1 gap-0 p-0">
            {header}
            <ScrollView
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
            {footer}
          </Drawer.Content>
        </Drawer>
      );
    }

    return (
      <PanelBottomSheet
        open={isPresented}
        onOpenChange={handleOpenChange}
        snapPoints={resolvedSnapPoints}
      >
        <PanelBottomSheet.Content
          detents={resolvedDetents}
          dragHandleOnly={dragHandleOnly}
        >
          {header ? (
            <PanelBottomSheet.Header>{header}</PanelBottomSheet.Header>
          ) : null}
          <PanelBottomSheet.Body>{children}</PanelBottomSheet.Body>
          {footer ? (
            <PanelBottomSheet.Footer>{footer}</PanelBottomSheet.Footer>
          ) : null}
        </PanelBottomSheet.Content>
      </PanelBottomSheet>
    );
  },
);
