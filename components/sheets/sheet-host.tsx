import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { router, useFocusEffect, type Href } from "expo-router";
import Animated from "react-native-reanimated";
import {
  BottomSheet,
  type BottomSheetMethods,
  type SheetAction,
  type SheetMenuItem,
} from "@/components/ui/bottom-sheet";
import { entering } from "@/components/ui/animate";
import { getSheet } from "@/lib/sheets/registry";
import { useUIStore, type SheetEntry } from "@/store/ui-store";
import {
  SheetChromeContext,
  SheetControllerContext,
  type SheetChrome,
  type SheetChromeRegistry,
} from "./sheet-context";
import { useHostVisibility } from "./use-host-visibility";

const EMPTY: SheetEntry[] = [];

/**
 * SheetHost — the global sheet for one screen context. Mounted by the tabs
 * shell, each root detail screen and the auth screens, so a sheet always
 * belongs to the screen it was opened on: push a screen over it and the
 * sheet goes away with its screen, then is there again on Back.
 *
 * Renders the top of its page stack (`sheetStacks` in store/ui-store.ts) inside one
 * BottomSheet. Pushing a page slides the new one in from the right inside
 * the same sheet (Revolut's "Get help"); Back — the header chevron — slides
 * the previous one back. The sheet's chrome (title, footer actions, ⋯ menu)
 * comes from the page via `useSheetChrome`.
 */
export function SheetHost() {
  const hostId = useId();
  const stack = useUIStore((s) => s.sheetStacks[hostId] ?? EMPTY);
  const direction = useUIStore((s) => s.sheetDirection[hostId] ?? "forward");
  const sheetRef = useRef<BottomSheetMethods>(null);
  const presentedRef = useRef(false);
  // Set while the host dismisses the sheet only to hide it (web, screen
  // covered) — that dismissal must keep the stack.
  const hidingRef = useRef(false);

  useEffect(() => {
    useUIStore.getState().registerSheetHost(hostId);
    return () => useUIStore.getState().unregisterSheetHost(hostId);
  }, [hostId]);

  useFocusEffect(
    useCallback(() => {
      useUIStore.getState().focusSheetHost(hostId);
    }, [hostId]),
  );

  useEffect(() => {
    if (stack.length > 0 && !presentedRef.current) {
      presentedRef.current = true;
      void sheetRef.current?.present();
    } else if (stack.length === 0 && presentedRef.current) {
      void sheetRef.current?.dismiss();
    }
  }, [stack.length]);

  useHostVisibility({ stackLength: stack.length, sheetRef, presentedRef, hidingRef });

  // ── Chrome published by the page ──────────────────────────────────────
  const latest = useRef<Record<string, SheetChrome>>({});
  // What's drawn: each page's chrome as of its last shape change.
  const [chromes, setChromes] = useState<
    Record<string, { signature: string; chrome: SheetChrome }>
  >({});
  const registry = useMemo<SheetChromeRegistry>(
    () => ({
      latest,
      publish: (key, signature, chrome) =>
        setChromes((s) =>
          s[key]?.signature === signature
            ? s
            : { ...s, [key]: { signature, chrome } },
        ),
    }),
    [],
  );
  // Calls the page's *latest* handler — the drawn chrome may be a few
  // renders old (it only refreshes on a shape change); its callbacks never are.
  const invoke = useCallback(
    (key: string, kind: "action" | "menu" | "close", id?: string) => {
      const current = latest.current[key];
      if (kind === "action") current?.actions?.find((a) => a.key === id)?.onPress();
      else if (kind === "menu") current?.menu?.find((m) => m.key === id)?.onSelect();
      else current?.onRequestClose?.();
    },
    [],
  );

  const top = stack[stack.length - 1];
  const definition = top ? getSheet(top.id) : undefined;
  const chrome = top ? chromes[top.key]?.chrome : undefined;

  // The page slides when it replaces another page — never for the first page
  // of a freshly opened sheet, which the sheet's own presentation animates.
  const animate = !(stack.length === 1 && direction === "forward");

  const controller = useMemo(
    () =>
      top
        ? {
            entryKey: top.key,
            depth: stack.length,
            push: (id: string, params?: Record<string, string | undefined>) =>
              useUIStore.getState().pushSheet(hostId, id, params),
            replace: (
              id: string,
              params?: Record<string, string | undefined>,
              dir?: "forward" | "back",
            ) => useUIStore.getState().replaceSheet(hostId, id, params, dir),
            back: () => useUIStore.getState().popSheet(hostId),
            popTo: (depth: number) =>
              useUIStore.getState().popSheetTo(hostId, depth),
            close: () => void sheetRef.current?.dismiss(),
            navigate: (href: Href) => router.push(href),
            sheetRef,
          }
        : null,
    [top, stack.length, hostId],
  );

  const actions: SheetAction[] | undefined = chrome?.actions?.map((a) => ({
    ...a,
    onPress: () => invoke(top!.key, "action", a.key),
  }));
  const menu: SheetMenuItem[] | undefined = chrome?.menu?.map((m) => ({
    ...m,
    onSelect: () => invoke(top!.key, "menu", m.key),
  }));

  return (
    <BottomSheet
      ref={sheetRef}
      snapPoints={definition?.snapPoints}
      title={chrome?.title}
      header={chrome?.header}
      actions={actions?.length ? actions : undefined}
      menu={menu?.length ? menu : undefined}
      onBack={stack.length > 1 ? () => useUIStore.getState().popSheet(hostId) : undefined}
      dismissable={chrome?.dismissable}
      onRequestClose={
        chrome?.onRequestClose ? () => invoke(top!.key, "close") : undefined
      }
      onDismiss={() => {
        presentedRef.current = false;
        if (hidingRef.current) {
          hidingRef.current = false;
          return;
        }
        latest.current = {};
        setChromes({});
        useUIStore.getState().clearSheet(hostId);
      }}
    >
      {top && definition && controller ? (
        <SheetChromeContext.Provider value={registry}>
          <SheetControllerContext.Provider value={controller}>
            <Animated.View
              key={top.key}
              entering={
                animate
                  ? direction === "forward"
                    ? entering.slideInRight
                    : entering.slideInLeft
                  : undefined
              }
            >
              <definition.Page params={top.params} />
            </Animated.View>
          </SheetControllerContext.Provider>
        </SheetChromeContext.Provider>
      ) : null}
    </BottomSheet>
  );
}
