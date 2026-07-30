import { StyleSheet } from "react-native";
import {
  MOBILE_PILL_H,
  SEARCH_SIZE,
  SIDEBAR_RADIUS,
  SIDEBAR_W,
} from "./constants";

export const s = StyleSheet.create({
  mainContainer: { flex: 1, position: "relative" },

  // ── Sidebar (md+) ──
  sidebarPill: { position: "absolute", overflow: "hidden" },
  sidebarContent: {
    flex: 1,
    paddingVertical: 8,
    justifyContent: "space-between",
  },
  scrollArea: { flex: 1 },
  group: { marginBottom: 6 },
  groupLabel: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 6,
    borderRadius: SIDEBAR_RADIUS,
    minHeight: 44,
  },
  pinRow: { marginBottom: 4 },
  iconSlot: {
    width: SIDEBAR_W - 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { flex: 1, fontSize: 14, fontWeight: "600" },
  starBtn: {
    paddingHorizontal: 10,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  absoluteSearchButton: {
    position: "absolute",
    height: SEARCH_SIZE,
    borderRadius: SIDEBAR_RADIUS,
    overflow: "hidden",
  },

  // ── Mobile bar (!md) ──
  tabButton: { alignItems: "center", justifyContent: "center", padding: 10 },
  mobileRow: {
    position: "absolute",
    flexDirection: "row",
    // flex-end, not center: the fixed-height search button must stay
    // bottom-aligned with the pill as the pill grows upward, instead of
    // drifting to the middle of the expanded panel. Visually identical while
    // collapsed, since both are the same height then.
    alignItems: "flex-end",
    gap: 8,
  },
  mobilePill: {
    flex: 1,
    overflow: "hidden",
    borderRadius: SIDEBAR_RADIUS,
    height: MOBILE_PILL_H,
  },
  mobileTabRow: {
    flexDirection: "row",
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  // Pins the collapsed icon row to the bottom of the pill so the space the
  // pill gains when expanding opens up above it.
  mobileTabRowBottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: MOBILE_PILL_H,
    alignItems: "center",
  },
  mobileTabFlex: { flex: 1 },
  /** Groups the module icons so they share 4 of the pill's 5 slots, leaving
   * the last for Settings or the overflow trigger. */
  mobileIconsGroup: { flexDirection: "row", flex: 4 },
  searchButton: {
    position: "relative",
    width: SEARCH_SIZE,
    height: SEARCH_SIZE,
    borderRadius: SIDEBAR_RADIUS,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
