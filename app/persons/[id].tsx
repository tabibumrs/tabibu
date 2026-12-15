import { useLocalSearchParams } from "expo-router";
import { PersonDetailContent } from "@/components/persons/person-detail-content";
import { withSheetHost } from "@/components/sheets/with-sheet-host";

function PersonDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id) return null;
  return <PersonDetailContent key={id} id={id} />;
}

export default withSheetHost(PersonDetailScreen);
