import { createContext, useContext } from "react";
import type { QueryParams } from "@/lib/api/http-client";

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
  /**
   * Value currently selected in the top-bar Select chip.
   * Empty string when the screen has no select slot or nothing is chosen.
   */
  selectedOption: string;
  /** Updated on every selection change in the top-bar Select chip. */
  setSelectedOption: (value: string) => void;
  /**
   * Whether the top-bar search input is currently expanded (mobile: replaces
   * the whole row; md+: morphs the search button into the input). Lives in
   * context rather than local component state because it's written deep
   * inside the header row and read by the top-level layout component to
   * conditionally mount the keyboard-adjacent overflow-pills sibling.
   */
  isSearchExpanded: boolean;
  setSearchExpanded: (value: boolean) => void;
  /**
   * Whether the filter BottomSheet is currently open. Lives in context for
   * the same reason as isSearchExpanded — written by the header row's
   * filter button, read by the top-level layout component to drive the
   * always-mounted <ScreenFilterSheet>.
   */
  isFilterExpanded: boolean;
  setFilterExpanded: (value: boolean) => void;
  /**
   * Last-applied filter/sort values, keyed the same way as
   * ScreenLayoutConfig.filters (by tab id, "" when the screen has no tabs).
   * Owned here rather than in the config so a tab's own body component can
   * subscribe to changes and react — ScreenFilterSheet only ever writes to
   * this via setFilterValues, it never calls back into the screen config.
   */
  filterValues: Record<string, QueryParams>;
  setFilterValues: (key: string, values: QueryParams) => void;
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
