import React from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUIStore } from "@/store/ui-store";
import {
  PILL_MARGIN,
  SIDEBAR_W,
  SIDEBAR_EXPANDED_W,
  MOBILE_PILL_H,
} from "@/components/ui/floating-tab-bar";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import {
  ActionButton,
  type ActionButtonFloatBounds,
  type ActionButtonItem,
} from "@/components/ui/action-button";
// TEMP: toast testing — remove this import once the toast overhaul is verified.
import { useToastExampleActions } from "@/components/examples/toast-examples";

// Distance the floating rail keeps from the screen edges when dragged.
const RAIL_MARGIN = 10;
// Height of the default (md) trigger FAB — h-14 in Tailwind = 56px.
const TRIGGER_SIZE = 56;

interface PatientWorkspaceProps {
  /** Extra rail items beyond the generic scaffold — e.g. patients/[id].tsx's
   * own "Record Vitals" action, which needs patient/active-visit state this
   * component doesn't own. */
  items?: ActionButtonItem[];
}

export function PatientWorkspace({ items = [] }: PatientWorkspaceProps) {
  const insets = useSafeAreaInsets();
  const { md } = useBreakpoint();
  const { width: screenW, height: screenH } = useWindowDimensions();

  // ── Draggable rail bounds — the app-shell-aware math ActionButton's
  // generic `float` mode doesn't know about (sidebar width, tab-bar height,
  // safe-area insets). The rail uses a bottom anchor so the trigger FAB
  // stays visually fixed when sub-items fan out upward (side="up").
  // railBaseBottom is the distance from the screen bottom to the trigger's
  // bottom edge at rest (translateY = 0).
  const railBaseTop = insets.top + 120;
  const railBaseBottom = screenH - railBaseTop - TRIGGER_SIZE;
  // Left dock must clear the floating sidebar so the rail doesn't slide
  // underneath it when parked on the left edge. When the sidebar is pinned open
  // we clear its full expanded width; otherwise just the collapsed rail.
  const sidebarPinned = useUIStore((s) => s.sidebarPinned);
  const railLeftBound = md
    ? insets.left +
      PILL_MARGIN +
      (sidebarPinned ? SIDEBAR_EXPANDED_W : SIDEBAR_W) +
      RAIL_MARGIN
    : insets.left + RAIL_MARGIN;
  // On mobile the floating tab bar occupies the bottom; clear it so the rail
  // can't be dragged behind it.
  const bottomClearance = md
    ? insets.bottom + RAIL_MARGIN
    : insets.bottom + PILL_MARGIN + MOBILE_PILL_H + RAIL_MARGIN;

  // minTranslateX/minTranslateY/maxTranslateY are called directly inside
  // action-button.tsx's Gesture.Pan().onUpdate()/.onEnd() — real Reanimated
  // worklets running on the UI thread. Reanimated's Babel plugin only
  // auto-workletizes a function it can see, at its own definition site,
  // being used in a worklet context — these are defined here, a different
  // file, with no such hint, so without an explicit "worklet" directive
  // they'd stay plain JS closures. Calling a non-worklet function from a
  // UI-thread worklet crashes hard natively with no JS-catchable error
  // (rather than a redbox), which is why this app-shell-aware math needs
  // block bodies + the directive instead of the more natural concise-arrow
  // form (a directive prologue requires a `{ ... }` body).
  const floatBounds: ActionButtonFloatBounds = {
    anchorRight: RAIL_MARGIN,
    anchorBottom: railBaseBottom,
    minTranslateX: ({ width }: { width: number; height: number }) => {
      "worklet";
      return railLeftBound + RAIL_MARGIN + width - screenW;
    },
    minTranslateY: ({ height }: { width: number; height: number }) => {
      "worklet";
      return insets.top + RAIL_MARGIN - railBaseTop - TRIGGER_SIZE + height;
    },
    maxTranslateY: () => {
      "worklet";
      return railBaseBottom - bottomClearance;
    },
  };

  const railPosition = useUIStore((s) => s.railPosition);
  const setRailPosition = useUIStore((s) => s.setRailPosition);

  // TEMP: toast testing — remove this line + the spread below once verified.
  const toastExampleItems = useToastExampleActions();

  return (
    <ActionButton
      float
      floatBounds={floatBounds}
      initialPosition={railPosition ?? undefined}
      onPositionChange={(side, topFraction) =>
        setRailPosition({ side, topFraction })
      }
      items={[...items, ...toastExampleItems]}
      side="up"
    />
  );
}
