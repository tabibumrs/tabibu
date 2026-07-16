import { Grid } from "@/components/ui/grid/grid";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { SummaryCard } from "./summary-card";
import type { SummaryCardConfig } from "@/types/screen-layout";

interface ScreenSummaryCardsProps {
  cards: SummaryCardConfig[];
}

export function ScreenSummaryCards({ cards }: ScreenSummaryCardsProps) {
  const { select } = useBreakpoint();
  const columns = select({ xs: 2, md: 4 }) ?? 2;

  return (
    <Grid
      data={cards}
      columns={columns}
      gap={12}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <SummaryCard card={item} />}
      scrollEnabled={false}
    />
  );
}
