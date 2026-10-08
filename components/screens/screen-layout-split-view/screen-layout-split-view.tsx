import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ScreenContainer } from "@/components/screens/screen-container";
import { ContainerWidthContext } from "@/hooks/container-width-context";
import { useDebouncedWidth } from "@/components/ui/data/use-debounced-width";
import { useThemeColor } from "@/hooks/use-theme-color";
import { Text } from "@/components/ui/text";

export interface ScreenLayoutSplitViewProps {
  /** Full pane content for the list/master side — its own ScreenLayoutConfig
   * must set `ignoreSidebarInset: true` (this component's outer
   * `ScreenContainer` already reserves the sidebar gutter once). */
  list: ReactNode;
  /** Full pane content for the detail side, or `null` when nothing is
   * selected yet — `emptyDetail` renders instead. Its own
   * ScreenLayoutConfig must also set `ignoreSidebarInset: true`. */
  detail: ReactNode | null;
  /** Shown instead of `detail` when it's `null`. Defaults to a plain
   * centered message, no special background — Telegram's own "Select a
   * chat to start messaging" empty state, minus the illustration. */
  emptyDetail?: ReactNode;
  /** Fixed width of the list pane. @default 360 */
  listWidth?: number;
}

function DefaultEmptyDetail() {
  return (
    <View className="flex-1 items-center justify-center">
      <Text muted>Select an item to view details</Text>
    </View>
  );
}

/**
 * A plain two-pane layout — not react-native-splitview or
 * react-resizable-panels (neither fit: the former forces the detail pane
 * into its own independent NavigationContainer, incompatible with Expo
 * Router's single root navigation tree; the latter is a web-only,
 * user-resizable primitive and this view is deliberately not resizable).
 * One file works identically on every platform — a flex row needs no Metro
 * platform split.
 *
 * Each pane wraps its content in a `ContainerWidthContext` provider seeded
 * from its own measured width (rAF-debounced, see `useDebouncedWidth`'s own
 * doc comment), so `useBreakpoint()` — and everything built on it,
 * `ScreenLayout`/`ScreenLayoutTabs` included — classifies each pane's own
 * chrome off the pane's box, not the whole window. See
 * `hooks/container-width-context.ts`.
 *
 * This component itself is unconditional: it always renders both panes side
 * by side. Whether to use it at all (vs. a plain pushed stack on a phone)
 * is the calling screen's own decision, made with the real top-level
 * `useBreakpoint()` before ever reaching here.
 */
export function ScreenLayoutSplitView({
  list,
  detail,
  emptyDetail,
  listWidth = 360,
}: ScreenLayoutSplitViewProps) {
  const borderColor = useThemeColor("border");
  const [listPaneWidth, onListPaneLayout] = useDebouncedWidth();
  const [detailPaneWidth, onDetailPaneLayout] = useDebouncedWidth();

  return (
    <ScreenContainer>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <View
          style={{
            width: listWidth,
            borderRightWidth: StyleSheet.hairlineWidth,
            borderColor,
          }}
          onLayout={onListPaneLayout}
        >
          {listPaneWidth != null ? (
            <ContainerWidthContext.Provider value={listPaneWidth}>
              {list}
            </ContainerWidthContext.Provider>
          ) : null}
        </View>
        <View style={{ flex: 1 }} onLayout={onDetailPaneLayout}>
          {detailPaneWidth != null ? (
            <ContainerWidthContext.Provider value={detailPaneWidth}>
              {detail ?? emptyDetail ?? <DefaultEmptyDetail />}
            </ContainerWidthContext.Provider>
          ) : null}
        </View>
      </View>
    </ScreenContainer>
  );
}
