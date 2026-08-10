import { FlashList, type FlashListProps } from "@shopify/flash-list";

/**
 * DataFlashList — a plain, portable wrapper around `@shopify/flash-list`'s
 * `FlashList` directly. No `Tabs.FlashList`, no sidebar-aware animated
 * padding, no collapsing-header integration — those are screen-shell
 * concerns `components/screens/screen-layout-tabs`'s `ScreenLayoutFlashList`
 * already owns for the "this list *is* the whole tab" case (e.g.
 * `patients/index.tsx`'s own list tab). Reach for *this* component instead
 * whenever a list needs to live *inside* a tab alongside other sibling
 * content (e.g. a summary card above it) — nesting a `ScreenLayoutFlashList`
 * there means paying for (and fighting) padding/header logic that belongs
 * to a different container.
 *
 * Usable either as a tab's own scrollable (real virtualization,
 * `ListHeaderComponent` passes straight through, unlike
 * `ScreenLayoutFlashList` which strips it) or nested — non-scrolling —
 * inside another scrollable region via `scrollEnabled={false}`, the same
 * pattern `components/ui/grid`'s `Grid` already uses when nested inside
 * `DataRow`'s own accordion sections.
 */
export type DataFlashListProps<T> = FlashListProps<T>;

export function DataFlashList<T>(props: DataFlashListProps<T>) {
  return (
    <FlashList
      {...props}
      contentContainerStyle={{
        padding: 16,
      }}
    />
  );
}
