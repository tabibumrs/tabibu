import { createContext, useContext } from "react";

export interface ScreenLayoutContextValue {
  /** Currently active tab id. Empty string when the screen has no tabs. */
  activeTab: string;
  /** Switch the active tab programmatically from the screen body. */
  onTabChange: (id: string) => void;
  /**
   * Live text the user is typing in the top-bar search input.
   * Empty string when there is no search slot or the field is blank.
   */
  searchQuery: string;
  /**
   * Currently selected date — defaults to today.
   * Will be driven by a calendar picker once that is implemented.
   */
  selectedDate: Date;
  /** Set the selected date (called by the calendar picker when ready). */
  setSelectedDate: (date: Date) => void;
}

export const ScreenLayoutContext =
  createContext<ScreenLayoutContextValue | null>(null);

/**
 * Access header state from anywhere inside a <ScreenLayout> screen.
 *
 * @example
 * const { activeTab, searchQuery, selectedDate } = useScreenLayout();
 */
export function useScreenLayout(): ScreenLayoutContextValue {
  const ctx = useContext(ScreenLayoutContext);
  if (!ctx) {
    throw new Error("useScreenLayout must be used inside <ScreenLayout>");
  }
  return ctx;
}
