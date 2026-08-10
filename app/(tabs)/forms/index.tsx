import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { EmptyTab } from "@/components/shared/empty-tab";

const CONFIG: ScreenLayoutConfig = {
  module: "forms",
  title: "Forms",
};

export default function FormsScreen() {
  return (
    <ScreenLayout config={CONFIG}>
      <EmptyTab label="Forms" />
    </ScreenLayout>
  );
}
