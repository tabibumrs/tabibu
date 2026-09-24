import { useEffect, useState } from "react";
import { ScreenLayoutFlashList } from "@/components/screens/screen-layout-tabs";
import {
  DataRow,
  DataFooter,
  DataSkeletonRow,
  type DataRowConfig,
} from "@/components/ui/data";
import { EmptyTab } from "@/components/shared/empty-tab";
import { useClinicalStore } from "@/store/clinical-store";
import type { Patient } from "@/types/patients";
import type { PatientConditionEntry } from "@/types/clinical";

const PER_PAGE = 20;

/** Flat view-model DataRow renders from — same "caller pre-flattens"
 * convention as allergies-tab.tsx's own AllergyRowView. condition falls
 * back to the coded concept's resolved name when no free-text value was
 * given, and vice versa — exactly one of the pair is ever set (see
 * PatientConditionEntry's own doc comment). */
interface ConditionRowView {
  id: string;
  condition: string;
  category?: string;
  clinical_status: string;
  laterality: string;
  severity?: string;
  onset_date?: string;
  end_date?: string;
  additional_detail?: string;
}

function toConditionRowView(entry: PatientConditionEntry): ConditionRowView {
  return {
    id: String(entry.id),
    condition:
      entry.condition_name ?? entry.condition_non_coded ?? "Unspecified",
    category: entry.category_name ?? entry.category_non_coded,
    clinical_status: entry.clinical_status,
    laterality: entry.laterality,
    severity: entry.severity,
    onset_date: entry.onset_date,
    end_date: entry.end_date,
    additional_detail: entry.additional_detail,
  };
}

const conditionRowConfig: DataRowConfig<ConditionRowView> = {
  id: { hidden: true },
  condition: { pinned: true, bold: true },
  clinical_status: { type: "status", order: 1 },
  severity: { type: "status", label: "Severity", order: 2, additional: true },
  category: { type: "badge", order: 3, additional: true },
  laterality: { label: "Laterality", order: 4, additional: true },
  onset_date: { type: "date", label: "Onset", order: 5, additional: true },
  end_date: { type: "date", label: "Resolved", order: 6, additional: true },
  additional_detail: {
    label: "Notes",
    order: 7,
    additional: true,
  },
};

interface ConditionsTabProps {
  patient: Patient;
  /** Registers this tab's own refresh with [id].tsx, which the header's
   * "Refresh" action fans out to whichever tab is currently active — same
   * pattern as allergies-tab.tsx's own onRegisterRefresh. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

export function ConditionsTab({
  patient,
  onRegisterRefresh,
}: ConditionsTabProps) {
  const conditions = useClinicalStore((s) => s.conditions);
  const conditionsOptions = useClinicalStore((s) => s.conditionsOptions);
  const fetchConditions = useClinicalStore((s) => s.fetchConditions);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function load(page = 1, per_page = PER_PAGE) {
    return fetchConditions(patient.id, { page, per_page });
  }

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id]);

  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return load(1, conditionsOptions?.meta.per_page ?? PER_PAGE)
      .then(() => {})
      .finally(() => setRefreshing(false));
  }

  // Re-registers on every render so [id].tsx always holds this tab's latest
  // closure — a ref assignment is cheap enough to skip a dependency array.
  useEffect(() => {
    onRegisterRefresh?.("conditions", handleRefresh);
  });

  const listData: (PatientConditionEntry | null)[] = loading
    ? Array.from({ length: 4 }, () => null)
    : conditions;

  return (
    <ScreenLayoutFlashList<PatientConditionEntry | null>
      data={listData}
      keyExtractor={(c, i) => (c ? String(c.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      showBg={true}
      renderItem={({ item }) =>
        item ? (
          <DataRow<ConditionRowView>
            key={item.id}
            id={String(item.id)}
            data={toConditionRowView(item)}
            config={conditionRowConfig}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={loading ? null : <EmptyTab label="Conditions" />}
      ListFooterComponent={
        <DataFooter
          meta={conditionsOptions?.meta}
          onPageChange={(page) =>
            load(page, conditionsOptions?.meta.per_page ?? PER_PAGE)
          }
          onPerPageChange={(perPage) => load(1, perPage)}
        />
      }
    />
  );
}
