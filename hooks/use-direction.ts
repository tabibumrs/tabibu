/**
 * The reading direction in force. Lives here (not beside `Direction`) so
 * `Text` can read it cheaply: Yoga's `direction` layout property doesn't
 * affect paragraph alignment, which React Native resolves from the global
 * `I18nManager.isRTL` instead — without this, RTL text mirrors its container
 * but stays left-aligned inside it.
 */
import { createContext, useContext } from 'react';
import { I18nManager } from 'react-native';

export type DirectionValue = 'ltr' | 'rtl';

/** What the device is set to, for anything outside a provider. */
export const deviceDirection = (): DirectionValue =>
  I18nManager.isRTL ? 'rtl' : 'ltr';

export const DirectionContext = createContext<DirectionValue | null>(null);

/**
 * The reading direction in force, for a component that has to flip maths Yoga
 * cannot flip for it. Safe with no provider mounted: it falls back to the
 * device's own setting.
 */
export function useDirection(): DirectionValue {
  return useContext(DirectionContext) ?? deviceDirection();
}

/**
 * `-1` in RTL, `1` otherwise — the form pixel maths (drag translation,
 * indicator offset, sweep) actually wants, instead of repeating
 * `dir === 'rtl' ? -x : x` at every call site.
 */
export function useDirectionSign(): 1 | -1 {
  return useDirection() === 'rtl' ? -1 : 1;
}
