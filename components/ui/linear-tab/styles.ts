import { StyleSheet } from "react-native";
import {
  GRID_ITEM_HEIGHT,
  GRID_PADDING,
} from "@/components/ui/linear-tab/constants";

// Positioning/sizing of the pill itself lives with the consumer (see
// floating-tab-bar's `s.mobileRow`/`s.mobilePill`) — this stylesheet only
// covers the expanded menu's own internals.
const styles = StyleSheet.create({
  expandedMenu: {
    flex: 1,
    padding: GRID_PADDING,
  },
  // Grid cells are narrow, so icon-above-label rather than side-by-side.
  menuItem: {
    height: GRID_ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 4,
    borderRadius: 16,
    position: "relative",
  },
  // Color is caller-supplied (ExpandedMenuItemProps.activeColor) so the
  // selection pill follows the app theme instead of a baked-in white.
  menuItemBackground: {
    borderRadius: 16,
  },
  menuIconContainer: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: {
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },
});

export { styles };
