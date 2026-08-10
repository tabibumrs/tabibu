import type { ReactElement, ReactNode } from "react";
import { Platform, View } from "react-native";
import { ScreenContainer } from "@/components/screens/screen-container";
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
 * The "screen" presentation surface — a routed modal, styled to match
 * register.tsx's own card/max-w-4xl/top-inset treatment exactly.
 *
 * Deliberately does NOT pass `modal` to ScreenContainer, even though the
 * route itself is presented via `presentation: "modal"` — ScreenContainer's
 * `modal` prop only ever controls one thing (whether it applies
 * sidebar-clearing left-padding), on the assumption that a native modal
 * floats above the sidebar. That's only true for modals declared at the
 * root Stack (add-profile, change-url); a modal nested inside the (tabs)
 * group — this one included — can't visually cover FloatingTabBar (a
 * sibling of <Tabs>, not inside its screen area), so telling
 * ScreenContainer to skip padding here just made the sidebar collide with
 * the content. Applying the normal (non-modal) padding keeps the sidebar
 * visible and navigable alongside the form, which is what we want anyway.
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
