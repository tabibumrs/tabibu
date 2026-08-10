import { Text, View } from "react-native";
import { getTemplate } from "@/lib/templates/registry";
import type { TemplateContext } from "@/types/templates";

interface TemplateRendererProps {
  templateId: string;
  data: unknown;
  context: TemplateContext;
}

/**
 * The future integration point for real template resolution + PDF
 * rendering (expo-print or equivalent — not installed yet). Deliberately
 * not called from anywhere in this pass: templates render already-
 * submitted clinical data, independent of DynamicForm's own submit flow,
 * per the proposal's own diagram (Clinical Data → Template Resolver →
 * Hospital Template → Template Renderer → PDF/Print).
 */
export function TemplateRenderer({ templateId }: TemplateRendererProps) {
  const template = getTemplate(templateId);

  return (
    <View className="items-center rounded-2xl bg-card px-4 py-12">
      <Text className="text-sm font-medium text-foreground">
        {template?.label ?? "Template"}
      </Text>
      <Text className="mt-1 text-sm text-muted-foreground">
        Printing isn&apos;t available yet.
      </Text>
    </View>
  );
}
