import { createContext, useContext, type RefObject } from "react";
import type { QueryParams } from "@/lib/api/http-client";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";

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
   * Whether the top-bar search input is expanded (mobile: replaces the row;
   * md+: morphs into the input). Lives in context because it's written deep
   * in the header row but read by the top-level layout component too.
   */
  isSearchExpanded: boolean;
  setSearchExpanded: (value: boolean) => void;
  /**
   * Imperative handle onto the filter BottomSheet owned by
   * <ScreenFilterSheet>. No "is it open" state to sync — the sheet closes
   * itself and nothing else needs to know when.
   */
  filterSheetRef: RefObject<BottomSheetMethods | null>;
  /**
   * Last-applied filter/sort values, keyed like ScreenLayoutConfig.filters
   * (tab id, "" when no tabs). Owned here (not in config) so a tab's body
   * can subscribe and react to changes.
   */
  filterValues: Record<string, QueryParams>;
  setFilterValues: (key: string, values: QueryParams) => void;
  /** See ScreenLayoutConfig.ignoreSidebarInset's own doc comment — set from
   * `config.ignoreSidebarInset ?? false` by whichever component owns this
   * provider, read by every downstream `targetPaddingLeft` computation. */
  ignoreSidebarInset: boolean;
  blurTintColor?: string;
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
