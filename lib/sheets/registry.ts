import type { ComponentType } from "react";
import type { SheetDetent } from "@lodev09/react-native-true-sheet";
import type { SheetParams } from "@/store/ui-store";

export interface SheetPageProps<P extends SheetParams = SheetParams> {
  params: P;
}

export interface SheetDefinition<P extends SheetParams = SheetParams> {
  id: string;
  /** The page's content. It declares its own chrome (title, footer actions,
   * menu) with `useSheetChrome`, and moves within the sheet with
   * `useSheet()` (components/sheets). */
  Page: ComponentType<SheetPageProps<P>>;
  /** @default ["auto", 0.98] */
  snapPoints?: SheetDetent[];
}

/** Module-scoped — a page registers itself with `registerSheet(...)` in its
 * own file (same pattern as lib/forms/registry.ts); adding a page never
 * touches the host. */
const registry = new Map<string, SheetDefinition>();

export function registerSheet<P extends SheetParams>(
  definition: SheetDefinition<P>,
): void {
  registry.set(definition.id, definition as unknown as SheetDefinition);
}

export function getSheet(id: string): SheetDefinition | undefined {
  return registry.get(id);
}
