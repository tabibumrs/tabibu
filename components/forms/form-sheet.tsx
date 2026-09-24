import { useEffect, useRef, type ReactElement, type ReactNode } from "react";
import {
  BottomSheet,
  type BottomSheetMethods,
} from "@/components/ui/bottom-sheet";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import { FormHeader } from "./form-renderer";

interface FormSheetProps<TDraft extends FormDraft> {
  definition: FormDefinition<TDraft>;
  context: FormContext;
  draft: TDraft;
  onDismiss: () => void;
  children: ReactNode;
  footer?: ReactElement;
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
  footer,
}: FormSheetProps<TDraft>) {
  const sheetRef = useRef<BottomSheetMethods>(null);

  useEffect(() => {
    sheetRef.current?.present();
  }, []);

  return (
    <BottomSheet
      ref={sheetRef}
      dragHandleOnly={true}
      header={
        <FormHeader
          definition={definition}
          context={context}
          draft={draft}
          onDismiss={onDismiss}
        />
      }
      footer={footer}
      onDismiss={onDismiss}
    >
      {children}
    </BottomSheet>
  );
}
