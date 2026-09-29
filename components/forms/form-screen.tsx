import type { ReactElement, ReactNode } from "react";
import { View } from "react-native";
import { KeyboardAvoidingScrollView } from "@/components/ui/keyboard-avoiding-scroll-view";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useModalInsets } from "@/hooks/use-modal-insets";
import { cn } from "@/lib/utils";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import { FormHeader } from "./form-renderer";
import { usePlatform } from "@/hooks/use-platform";

interface FormScreenProps<TDraft extends FormDraft> {
  definition: FormDefinition<TDraft>;
  context: FormContext;
  draft: TDraft;
  onDismiss: () => void;
  children: ReactNode;
  footer?: ReactElement;
}

/**
 * Routed modal styled to match register.tsx's card/max-w-4xl treatment.
 * Uses normal (non-modal) sidebar padding — unlike root-level modals
 * (add-profile, change-url), a modal nested inside (tabs) can't visually
 * cover FloatingTabBar, so it should keep the sidebar visible instead.
 */
export function FormScreen<TDraft extends FormDraft>({
  definition,
  context,
  draft,
  onDismiss,
  children,
  footer,
}: FormScreenProps<TDraft>) {
  const { isAndroid } = usePlatform();
  const { md } = useBreakpoint();
  const insets = useModalInsets();
  return (
    <View
      className="bg-background w-full h-full flex-1"
      style={{
        paddingTop: isAndroid ? insets.top : 0,
        paddingBottom: insets.bottom,
      }}
    >
      <FormHeader
        definition={definition}
        context={context}
        draft={draft}
        onDismiss={onDismiss}
        presentation="screen"
      />
      <KeyboardAvoidingScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      >
        <View className={cn("w-full self-center", md && "max-w-4xl")}>
          {children}
        </View>
      </KeyboardAvoidingScrollView>
      {footer}
    </View>
  );
}
