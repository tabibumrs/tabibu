import { View } from "react-native";
import { Spinner } from "@/components/ui/spinner";

/** Full-bleed loading placeholder — fills whatever container it's placed
 * in, e.g. one tab's own content pane while a screen's shell (header, tab
 * strip) has already rendered but the data that pane depends on hasn't
 * resolved yet. Prefer this over leaving a screen blank while its shell can
 * already show something real. */
export function FullScreenLoader() {
  return (
    <View className="flex-1 w-full h-full items-center justify-center">
      <Spinner size="lg" />
    </View>
  );
}
