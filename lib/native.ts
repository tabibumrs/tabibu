/**
 * Optional bridge to the platform's UI toolkit (SwiftUI on iOS, Jetpack
 * Compose on Android), used via a `native` prop on select components.
 * Lazily resolved and optional — `npx expo install @expo/ui`; callers fall
 * back to the styled implementation when it's missing.
 *
 * Theme tokens (`className`, variant props) do not apply in native mode —
 * the platform draws its own colours/metrics. `colorScheme` is the only
 * theme signal it accepts; always mount natives via `NativeHost`, not
 * `Host` directly, or the control stops tracking the app's theme.
 */
import { Platform } from 'react-native';
import type { ComponentType, ReactNode } from 'react';

export { NativeHost, type NativeHostProps } from '@/lib/native-host';

interface NativeUIModule {
  Host: ComponentType<{
    children?: ReactNode;
    /**
     * Which axes the platform is allowed to size. Not a one-off measurement —
     * the host keeps overwriting `style` on that axis whenever the platform's
     * measured geometry changes, so a control that re-lays-out under press
     * drags everything below it along. Never match an axis whose size you
     * already know; state it in `style` instead and match only where the
     * platform genuinely decides (e.g. a picker's compact-vs-wheel width).
     */
    matchContents?: boolean | { vertical?: boolean; horizontal?: boolean };
    /**
     * Which safe areas the host lets the platform inset its content for.
     * Every host here passes `keyboard`, not optional — a hosting controller
     * insets for the keyboard by default, which shifts content *inside* the
     * box RN gave it while RN's own layout thinks nothing moved. Not `all`:
     * RN owns layout here, but the notch/home-indicator stay the platform's.
     */
    ignoreSafeArea?: 'all' | 'container' | 'keyboard';
    /**
     * The appearance the platform draws the control in. Passed by
     * `NativeHost` from the app's theme — otherwise the host resolves it
     * from the system, which doesn't track runtime theme changes.
     */
    colorScheme?: 'light' | 'dark';
    style?: unknown;
    [key: string]: unknown;
  }>;
  /**
   * Hosts React Native views inside the native tree. Anything of ours that
   * goes inside a native container has to be wrapped in this or the native
   * layout does not measure it — children spill outside their container.
   */
  RNHostView: ComponentType<{
    children?: ReactNode;
    matchContents?: boolean;
    style?: unknown;
  }>;
  /**
   * `style` is not a React Native style — it's the small portable subset
   * (width, height, padding, backgroundColor, borderRadius, opacity) that
   * compiles to real SwiftUI/Compose modifiers.
   */
  Button: ComponentType<Record<string, unknown>>;
  Switch: ComponentType<Record<string, unknown>>;
  Slider: ComponentType<Record<string, unknown>>;
  Picker: ComponentType<Record<string, unknown>> & {
    Item: ComponentType<Record<string, unknown>>;
  };
  BottomSheet: ComponentType<Record<string, unknown>>;
}

let resolved = false;
let module: NativeUIModule | null = null;

/**
 * The native UI module, or null when it is not installed or the platform has
 * no toolkit behind it. Resolved once and cached — a failed require is not
 * retried on every render.
 */
export function getNativeUI(): NativeUIModule | null {
  if (resolved) return module;
  resolved = true;

  // Web has no SwiftUI and no Compose; @expo/ui renders plain views there,
  // which loses the styling without gaining anything.
  if (Platform.OS === 'web') return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('@expo/ui') as NativeUIModule;
  } catch {
    module = null;
  }

  return module;
}

/** Whether `native` will actually render a platform control. */
export function hasNativeUI(): boolean {
  return getNativeUI() !== null;
}

/**
 * SwiftUI view modifiers for looks the portable API can't express — chiefly
 * Liquid Glass (iOS 26's material for its own floating controls). iOS only,
 * lazily resolved; Android has no equivalent material.
 */
interface SwiftUIModifiers {
  buttonStyle: (
    style:
      | 'automatic'
      | 'bordered'
      | 'borderedProminent'
      | 'borderless'
      | 'glass'
      | 'glassProminent'
      | 'plain'
  ) => unknown;
  buttonBorderShape: (
    shape: 'automatic' | 'capsule' | 'roundedRectangle' | 'circle',
    cornerRadius?: number
  ) => unknown;
  controlSize: (size: 'mini' | 'small' | 'regular' | 'large' | 'extraLarge') => unknown;
  /**
   * Paints the sheet's own surface (including the grabber strip and
   * safe-area inset), not a background behind its content. iOS 16.4+ only —
   * silently inert below that, same trap as glass being inert pre-iOS 26.
   */
  presentationBackground: (color: string) => unknown;
  /**
   * Greys a control out and stops it responding. Optional because the module
   * is cast whole rather than feature-checked — an older `@expo/ui` without
   * it should degrade to a still-tappable row, not crash. Call via a guard.
   */
  disabled?: (disabled: boolean) => unknown;
  /**
   * Fires when the view mounts/unmounts — the only signal available for menu
   * open state, since SwiftUI builds a menu's content only once presented.
   * Optional for the same reason as `disabled`: a missing version should
   * lose the backdrop, not crash.
   */
  onAppear?: (handler: () => void) => unknown;
  onDisappear?: (handler: () => void) => unknown;
}

/**
 * SwiftUI-only components with no cross-toolkit equivalent — a popover
 * anchors to a view and adapts on compact screens, and Compose's nearest
 * relative (dropdown menu) is a different control with different rules.
 * Android keeps the styled panel instead.
 */
interface SwiftUIComponents {
  Host: ComponentType<{
    children?: ReactNode;
    matchContents?: boolean | { vertical?: boolean; horizontal?: boolean };
    ignoreSafeArea?: 'all' | 'container' | 'keyboard';
    /** As on the portable host above — see `NativeHost`. */
    colorScheme?: 'light' | 'dark';
    style?: unknown;
  }>;
  RNHostView: ComponentType<{ children?: ReactNode; matchContents?: boolean }>;
  Popover: ComponentType<{
    children?: ReactNode;
    isPresented?: boolean;
    onIsPresentedChange?: (isPresented: boolean) => void;
    attachmentAnchor?: 'leading' | 'trailing' | 'center' | 'top' | 'bottom';
    arrowEdge?: 'leading' | 'trailing' | 'top' | 'bottom' | 'none';
  }> & {
    Trigger: ComponentType<{ children?: ReactNode }>;
    Content: ComponentType<{ children?: ReactNode }>;
  };
}

let swiftUIResolved = false;
let swiftUI: SwiftUIComponents | null = null;

export function getSwiftUI(): SwiftUIComponents | null {
  if (swiftUIResolved) return swiftUI;
  swiftUIResolved = true;

  if (Platform.OS !== 'ios') return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('@expo/ui/swift-ui') as Partial<SwiftUIComponents>;
    // A version without the popover is not an error; it is a fallback to the
    // styled panel, which is what every missing native path here does.
    swiftUI =
      module.Host && module.RNHostView && module.Popover
        ? (module as SwiftUIComponents)
        : null;
  } catch {
    swiftUI = null;
  }

  return swiftUI;
}

/**
 * A hosting boundary, as both toolkits declare it. The same three props matter
 * on either side — see `NativeUIModule.Host` above for what each one costs.
 */
type NativeHostComponent = ComponentType<{
  children?: ReactNode;
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean };
  ignoreSafeArea?: 'all' | 'container' | 'keyboard';
  colorScheme?: 'light' | 'dark';
  style?: unknown;
}>;

type RNHostComponent = ComponentType<{
  children?: ReactNode;
  matchContents?: boolean;
  style?: unknown;
}>;

/**
 * SwiftUI's menu and its row button. Resolved separately from `getSwiftUI`
 * so a module shipping only one of the two doesn't take down the other.
 */
interface SwiftUIMenuComponents {
  Host: NativeHostComponent;
  RNHostView: RNHostComponent;
  /**
   * `label` also accepts a React element, passed through a native slot —
   * this is what lets the trigger stay a real Fab rather than a platform
   * button wearing its name.
   */
  Menu: ComponentType<{
    label?: ReactNode;
    children?: ReactNode;
    modifiers?: unknown[];
  }>;
  Button: ComponentType<{
    label?: string;
    systemImage?: string;
    role?: 'default' | 'cancel' | 'destructive';
    onPress?: () => void;
    modifiers?: unknown[];
  }>;
  /** A row-separating hairline — SwiftUI's own `Divider`, valid inside `Menu`. */
  Divider: ComponentType<Record<string, unknown>>;
}

let swiftUIMenuResolved = false;
let swiftUIMenu: SwiftUIMenuComponents | null = null;

export function getSwiftUIMenu(): SwiftUIMenuComponents | null {
  if (swiftUIMenuResolved) return swiftUIMenu;
  swiftUIMenuResolved = true;

  if (Platform.OS !== 'ios') return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('@expo/ui/swift-ui') as Partial<SwiftUIMenuComponents>;
    swiftUIMenu =
      module.Host && module.RNHostView && module.Menu && module.Button && module.Divider
        ? (module as SwiftUIMenuComponents)
        : null;
  } catch {
    swiftUIMenu = null;
  }

  return swiftUIMenu;
}

/**
 * Compose's dropdown menu answers the same need as SwiftUI's menu but with
 * a different shape: it's controlled (takes open state rather than owning
 * it) and splits trigger/items into named slots rather than a label prop.
 */
interface ComposeMenuComponents {
  Host: NativeHostComponent;
  RNHostView: RNHostComponent;
  Text: ComponentType<{ children?: ReactNode; color?: string }>;
  DropdownMenu: ComponentType<{
    children?: ReactNode;
    expanded?: boolean;
    onDismissRequest?: () => void;
  }> & {
    Trigger: ComponentType<{ children?: ReactNode }>;
    Items: ComponentType<{ children?: ReactNode }>;
  };
  DropdownMenuItem: ComponentType<{
    children?: ReactNode;
    enabled?: boolean;
    onClick?: () => void;
    elementColors?: { textColor?: string; disabledTextColor?: string };
  }> & {
    Text: ComponentType<{ children?: ReactNode }>;
    LeadingIcon: ComponentType<{ children?: ReactNode }>;
  };
  /** A row-separating hairline — Compose's own `HorizontalDivider`. */
  HorizontalDivider: ComponentType<Record<string, unknown>>;
}

let composeMenuResolved = false;
let composeMenu: ComposeMenuComponents | null = null;

export function getComposeMenu(): ComposeMenuComponents | null {
  if (composeMenuResolved) return composeMenu;
  composeMenuResolved = true;

  if (Platform.OS !== 'android') return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('@expo/ui/jetpack-compose') as Partial<ComposeMenuComponents>;
    composeMenu =
      module.Host &&
      module.RNHostView &&
      module.DropdownMenu &&
      module.DropdownMenuItem &&
      module.HorizontalDivider
        ? (module as ComposeMenuComponents)
        : null;
  } catch {
    composeMenu = null;
  }

  return composeMenu;
}

let modifiersResolved = false;
let modifiers: SwiftUIModifiers | null = null;

export function getSwiftUIModifiers(): SwiftUIModifiers | null {
  if (modifiersResolved) return modifiers;
  modifiersResolved = true;

  if (Platform.OS !== 'ios') return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    modifiers = require('@expo/ui/swift-ui/modifiers') as SwiftUIModifiers;
  } catch {
    modifiers = null;
  }

  return modifiers;
}

/**
 * Compose view modifiers — Android's own modifier vocabulary, so shared
 * needs are answered separately here rather than reusing the SwiftUI side.
 */
interface ComposeModifiers {
  background: (color: string) => unknown;
}

let composeResolved = false;
let compose: ComposeModifiers | null = null;

export function getComposeModifiers(): ComposeModifiers | null {
  if (composeResolved) return compose;
  composeResolved = true;

  if (Platform.OS !== 'android') return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    compose = require('@expo/ui/jetpack-compose/modifiers') as ComposeModifiers;
  } catch {
    compose = null;
  }

  return compose;
}
