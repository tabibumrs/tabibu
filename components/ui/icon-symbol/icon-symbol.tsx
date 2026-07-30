// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Record<
  SymbolViewProps["name"],
  ComponentProps<typeof MaterialIcons>["name"]
>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  // Outline house — lighter than house.fill, and stays a distinct shape from
  // the 3x3 grid used by the mobile bar's overflow trigger. MaterialIcons has
  // no outline home in this font, so Android/web falls back to the filled one.
  house: "home",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "eye.fill": "visibility",
  "eye.slash": "visibility-off",
  magnifyingglass: "search",
  xmark: "close",
  "square.grid.2x2.fill": "apps",
  // Overflow-menu trigger — 3x3 dot grid, matching the grid the menu opens into.
  "circle.grid.3x3.fill": "apps",
  "person.2.fill": "group",
  "waveform.path.ecg": "timeline",
  "cross.case.fill": "medical-services",
  "pills.fill": "local-pharmacy",
  "testtube.2": "science",
  "chart.xyaxis.line": "show-chart",
  "gearshape.fill": "settings",
  // Sidebar rail + star/pin controls
  star: "star-border",
  "star.fill": "star",
  "line.3.horizontal": "menu",
  "chevron.left": "chevron-left",
  "chevron.down": "expand-more",
  "chevron.up": "expand-less",
  // Module quick actions
  "person.badge.plus": "person-add",
  "heart.text.square": "monitor-heart",
  stethoscope: "medical-services",
  pills: "medication",
  // Top bar + filters
  calendar: "calendar-today",
  "line.3.horizontal.decrease": "filter-list",
  // Patient detail
  "phone.fill": "call",
  pencil: "edit",
  "doc.text": "description",
  // Chart workspace
  cart: "shopping-cart",
  "cart.fill": "shopping-cart",
  ellipsis: "more-horiz",
  "ellipsis.circle": "more-horiz",
  "person.3.fill": "groups",
  plus: "add",
  // Visit / queue actions
  "play.circle": "play-circle-outline",
  "xmark.circle": "cancel",
  "xmark.circle.fill": "cancel",
  "arrow.right.circle": "arrow-forward-ios",
  checkmark: "check",
  // Drag handle
  "arrow.up.and.down.and.arrow.left.and.right": "open-with",
  // Auth / login
  "lock.fill": "lock",
  "person.fill": "person",
  link: "link",
  trash: "delete",
  // New modules
  "shield.fill": "shield",
  "list.clipboard": "assignment",
  "calendar.badge.plus": "event-available",
  "creditcard.fill": "credit-card",
  "shippingbox.fill": "inventory",
  "bell.fill": "notifications",
  "puzzlepiece.extension.fill": "extension",
  // Settings screens
  "paintbrush.fill": "palette",
  "envelope.fill": "email",
  "questionmark.circle": "help-outline",
  wrench: "build",
  faceid: "fingerprint",
  "chart.bar.fill": "bar-chart",
  "exclamationmark.triangle.fill": "warning",
  "hand.raised.fill": "privacy-tip",
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return (
    <MaterialIcons
      color={color}
      size={size}
      name={MAPPING[name]}
      style={style}
    />
  );
}
