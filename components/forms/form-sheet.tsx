import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import {
  BottomSheet,
  type BottomSheetMethods,
  type SheetAction,
} from "@/components/ui/bottom-sheet";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import { FormHeader } from "./form-renderer";

interface FormSheetProps<TDraft extends FormDraft> {
  definition: FormDefinition<TDraft>;
  context: FormContext;
  draft: TDraft;
  onDismiss: () => void;
  children: ReactNode;
  actions?: SheetAction[];
  /** Lets the caller dismiss the sheet natively (animated) — clearing the
   * caller's own state should wait for `onDismiss`, which fires once the
   * sheet has actually gone, not unmount it out from under the animation. */
  sheetRef?: RefObject<BottomSheetMethods | null>;
  /** See BottomSheet's own doc comment — forwarded unchanged. */
  dismissable?: boolean;
  /** See BottomSheet's own doc comment — forwarded unchanged. */
  onRequestClose?: () => void;
}

/** md+ presentation — a sheet on native, a side Drawer on wide screens, via
 * BottomSheet's own existing responsive split. Covers both the "Sheet" and
 * "Panel/Drawer" surfaces from the proposal's device table with one
 * component. Presents itself on mount since FormHost only renders this once
 * it has already decided this is the right surface for the device. */
export function FormSheet<TDraft extends FormDraft>({
  definition,
  context,
  draft,
  onDismiss,
  children,
  actions,
  sheetRef: externalRef,
  dismissable,
  onRequestClose,
}: FormSheetProps<TDraft>) {
  const internalRef = useRef<BottomSheetMethods>(null);
  const sheetRef = externalRef ?? internalRef;

  useEffect(() => {
    sheetRef.current?.present();
  }, [sheetRef]);

  return (
    <BottomSheet
      ref={sheetRef}
      header={
        <FormHeader
          definition={definition}
          context={context}
          draft={draft}
          onDismiss={onDismiss}
          presentation="sheet"
        />
      }
      actions={actions}
      onDismiss={onDismiss}
      dismissable={dismissable}
      onRequestClose={onRequestClose}
    >
      {children}
    </BottomSheet>
  );
}
