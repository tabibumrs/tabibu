import type { ReactNode } from "react";
import { View } from "react-native";
import { ListGroup } from "@/components/ui/list-row";

interface SettingsSectionProps {
  title?: string;
  /** Small caption below the group — e.g. an explainer for a set of toggles. */
  footer?: string;
  /** SettingsRow elements. */
  children: ReactNode;
}

/** A group of SettingsRows — ListGroup with the settings screens' spacing.
 * No dividers between rows; the group's surface does the grouping. */
export function SettingsSection({ title, footer, children }: SettingsSectionProps) {
  return (
    <View className="mb-6">
      <ListGroup title={title} footer={footer}>
        {children}
      </ListGroup>
    </View>
  );
}
