import React, { useMemo } from "react";
import {
  CommandMenu,
  type CommandItem,
} from "@/components/ui/command-menu/command-menu";
import { usePatientsStore } from "@/store/patients-store";
import { listName } from "@/lib/format";

/**
 * Reuses the spotlight (command menu) as a patient picker (design.md §5.3) —
 * the "search a patient" step shared by Add-to-queue and Triage intake.
 */
interface PatientPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (patientId: string) => void;
  /** Patient ids to hide (e.g. already in the queue). */
  excludeIds?: string[];
}

export function PatientPicker({
  open,
  onOpenChange,
  onSelect,
  excludeIds = [],
}: PatientPickerProps) {
  const patients = usePatientsStore((s) => s.patients);

  const items: CommandItem[] = useMemo(
    () =>
      patients
        .filter((p) => !excludeIds.includes(p.id))
        .map((p) => ({
          label: `${listName(p.givenName, p.familyName)} · ${p.mrn}`,
          value: p.id,
          group: "Patients",
        })),
    [patients, excludeIds],
  );

  return (
    <CommandMenu
      open={open}
      onOpenChange={onOpenChange}
      items={items}
      placeholder="Search patient by name or ID…"
      emptyText="No matching patient."
      onSelect={(value) => onSelect(value)}
    />
  );
}
