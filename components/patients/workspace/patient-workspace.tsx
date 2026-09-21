import { useWindowDimensions, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUIStore } from "@/store/ui-store";
import { PILL_MARGIN, MOBILE_PILL_H } from "@/components/ui/floating-tab-bar";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import {
  ActionButton,
  type ActionButtonFloatBounds,
  type ActionButtonItem,
} from "@/components/ui/action-button";
// TEMP: toast testing — remove this import once the toast overhaul is verified.
import { useToastExampleActions } from "@/components/examples/toast-examples";

// Distance the floating rail keeps from the screen edges when dragged.
const RAIL_MARGIN = Platform.OS === "ios" ? -5 : 10;
// Height of the default (md) trigger FAB — h-14 in Tailwind = 56px.
const TRIGGER_SIZE = 54;

interface PatientWorkspaceProps {
  /** Extra rail items beyond the generic scaffold — e.g. patients/[id].tsx's
   * own "Record Vitals" action, which needs patient/active-visit state this
   * component doesn't own. */
  items?: ActionButtonItem[];
}

export function PatientWorkspace({ items = [] }: PatientWorkspaceProps) {
  const rawInsets = useSafeAreaInsets();
  const { md } = useBreakpoint();
  const { height: rawScreenH } = useWindowDimensions();

  // Rounded here, once, before anything downstream sees them — insets and
  // window height are live subscriptions with sub-pixel jitter across
  // refocus, which was re-triggering action-button.tsx's re-clamp effect
  // and visibly nudging the docked trigger. Rounding kills that jitter at
  // the source.
  const insets = {
    top: Math.round(rawInsets.top),
    bottom: Math.round(rawInsets.bottom),
    left: Math.round(rawInsets.left),
    right: Math.round(rawInsets.right),
  };
  const screenH = Math.round(rawScreenH);

  // Draggable rail bounds — app-shell-aware math (tab-bar height, safe-area
  // insets) that ActionButton's generic `float` mode doesn't know about.
  // Bottom-anchored so the trigger FAB stays fixed when sub-items fan out;
  // railBaseBottom is its rest distance from the screen bottom.
  const railBaseTop = insets.top + 120;
  const railBaseBottom = screenH - railBaseTop - TRIGGER_SIZE;
  // On mobile the floating tab bar occupies the bottom; clear it so the rail
  // can't be dragged behind it.
  const bottomClearance = md
    ? insets.bottom + RAIL_MARGIN
    : insets.bottom + PILL_MARGIN + MOBILE_PILL_H + RAIL_MARGIN;

  // These run inside action-button.tsx's UI-thread Gesture.Pan worklets.
  // Reanimated's Babel plugin only auto-workletizes functions it sees used
  // in a worklet context at their own definition site — since these are
  // defined in a different file, they need the explicit "worklet"
  // directive (hence block bodies, not concise arrows) or calling them
  // crashes natively with no JS-catchable error.
  const floatBounds: ActionButtonFloatBounds = {
    anchorRight: RAIL_MARGIN,
    anchorBottom: railBaseBottom,
    minTranslateY: ({ height }: { width: number; height: number }) => {
      "worklet";
      return insets.top + RAIL_MARGIN - railBaseTop - TRIGGER_SIZE + height;
    },
    maxTranslateY: () => {
      "worklet";
      return railBaseBottom - bottomClearance;
    },
    // Every real input the functions above read (action-button.tsx can't
    // diff the closures themselves, since they're new every render).
    boundsKey: `${screenH}:${md}:${insets.top}:${insets.bottom}`,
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
      onPositionChange={(offsetY) => setRailPosition({ offsetY })}
      items={[...items, ...toastExampleItems]}
    />
  );
}
