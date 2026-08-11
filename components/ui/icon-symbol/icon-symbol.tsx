// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";
import Animated from "react-native-reanimated";
import { useSpinAnimation } from "@/components/ui/animate";
import { parseIconName } from "./parse-name";

type IconMapping = Record<
  SymbolViewProps["name"],
  ComponentProps<typeof MaterialIcons>["name"]
>;
type BaseIconSymbolName = keyof typeof MAPPING;
// Any base name, optionally prefixed with a recognized animation verb — see
// parse-name.ts's own doc comment.
type IconSymbolName = BaseIconSymbolName | `spin.${BaseIconSymbolName}`;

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
  "doc.text.fill": "description",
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
  "arrow.clockwise": "refresh",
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
  // Toast variant icons
  "checkmark.circle.fill": "check-circle",
  "info.circle.fill": "info",
  "pause.fill": "pause",
  "play.fill": "play-arrow",
  // Settings row "link" variant — opens something outside the current
  // navigation stack (external URL), as distinct from chevron.right's
  // "drill down within this app" meaning.
  "arrow.up.right": "north-east",
  // Settings profile header
  "camera.fill": "photo-camera",
  "person.crop.circle.fill": "account-circle",
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 *
 * `name` alone drives animation — no separate trigger prop. Passing
 * "spin.arrow.clockwise" spins immediately and indefinitely; the caller
 * stops it by swapping the name back to the plain "arrow.clockwise" on its
 * next render (e.g. once a promise it kicked off settles). See
 * parse-name.ts and useSpinAnimation's own doc comments — this keeps every
 * consumer (ScreenActionsRow included) unaware of animation state; they
 * just pass whatever name string is currently appropriate.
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
  const { verb, base } = parseIconName<BaseIconSymbolName>(name);
  const spinStyle = useSpinAnimation(verb === "spin");

  const icon = (
    <MaterialIcons
      color={color}
      size={size}
      name={MAPPING[base]}
      style={style}
    />
  );

  if (verb === "spin") {
    return (
      <Animated.View style={[{ width: size, height: size }, spinStyle]}>
        {icon}
      </Animated.View>
    );
  }
  return icon;
}
