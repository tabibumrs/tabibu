/**
 * The host every native control mounts in, told which appearance to draw.
 *
 * A hosting controller resolves colour scheme from the system appearance,
 * not the app's theme — so without this, a dark-themed app on a light-mode
 * phone gets a light control, and toggling the app theme at runtime doesn't
 * update it. `colorScheme` is the one signal the toolkit accepts, so it's
 * passed here explicitly.
 *
 * `host` arrives as a prop (rather than being resolved here) because two
 * resolvers exist (`getNativeUI()` for portable, `getSwiftUI()` for
 * iOS-only) and the caller already picked the right one — this also keeps
 * the module bridge from importing this file while it re-exports it.
 *
 * This is a component, not a hook, because `useThemeMode` can't be called
 * conditionally — a hook here would subscribe every control in a list to
 * theme changes instead of just the ones that actually mount a native host.
 */
import type { ComponentType, ReactNode } from 'react';
import { useThemeMode } from '@/hooks/use-theme';

/**
 * A type alias, not an interface — load-bearing, since only an alias gets
 * an implicit index signature, needed to satisfy the bridge's `Host` prop type.
 */
type NativeHostRenderProps = {
  children?: ReactNode;
  colorScheme?: 'light' | 'dark';
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean };
  ignoreSafeArea?: 'all' | 'container' | 'keyboard';
  style?: unknown;
};

export interface NativeHostProps {
  /**
   * The host component to render — `Host` from `getNativeUI()` for a portable
   * control, or from `getSwiftUI()` for an iOS-only one.
   */
  host: ComponentType<NativeHostRenderProps>;
  children?: ReactNode;
  /** Whether the host resizes itself to the platform content. */
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean };
  /** Which safe areas the host lets the platform inset its content for. */
  ignoreSafeArea?: 'all' | 'container' | 'keyboard';
  style?: unknown;
}

export function NativeHost({ host: Host, children, ...props }: NativeHostProps) {
  const { mode } = useThemeMode();

  return (
    <Host colorScheme={mode} {...props}>
      {children}
    </Host>
  );
}
