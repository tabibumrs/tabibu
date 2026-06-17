import {
  CommandMenu,
  type CommandItem,
} from "@/components/ui/command-menu/command-menu";
import { useBreakpoint } from "@/hooks/use-breakpoint";

export const SEARCH_ITEMS: CommandItem[] = [
  { label: "Home", value: "home", group: "Navigation" },
  { label: "Explore", value: "explore", group: "Navigation" },
  {
    label: "New Patient Vitals",
    value: "new-patient-vitals",
    group: "Actions",
  },
  {
    label: "New Patient Medications",
    value: "new-patient-medications",
    group: "Actions",
  },
  {
    label: "New Patient Record",
    value: "new-patient-record",
    group: "Actions",
  },
  { label: "Search Records", value: "search-records", group: "Actions" },
  { label: "Settings", value: "settings", group: "Settings" },
];

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect?: (value: string) => void;
}

export function SearchModal({
  open,
  onOpenChange,
  onSelect,
}: SearchModalProps) {
  const { select } = useBreakpoint();
  return (
    <CommandMenu
      open={open}
      onOpenChange={onOpenChange}
      items={SEARCH_ITEMS}
      placeholder="Search records, actions..."
      onSelect={onSelect}
      layout="grid"
      minColumns={select({ xs: 1, sm: 2, md: 3 })}
    />
  );
}
