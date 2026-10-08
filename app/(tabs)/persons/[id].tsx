import { useLocalSearchParams } from "expo-router";
import { PersonDetailContent } from "@/components/persons/person-detail-content";

export default function PersonDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id) return null;
  return <PersonDetailContent key={id} id={id} />;
}
