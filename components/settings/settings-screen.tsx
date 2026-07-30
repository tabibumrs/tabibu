import type { ReactNode } from "react";
import { View } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useBreakpoint } from "@/hooks/use-breakpoint";

/** Settings content is a single column of list rows — it never benefits from
 * stretching to the full sidebar-width canvas the way a data table does. */
const MAX_WIDTH = 720;

interface SettingsScreenProps {
  config: ScreenLayoutConfig;
  children: ReactNode;
}

export function SettingsScreen({ config, children }: SettingsScreenProps) {
  const { md } = useBreakpoint();
  return (
    <ScreenLayout config={config}>
      <View
        className="w-full self-center"
        style={md ? { maxWidth: MAX_WIDTH } : undefined}
      >
        {children}
      </View>
    </ScreenLayout>
  );
}
