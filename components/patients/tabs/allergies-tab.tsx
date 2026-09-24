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
import type { AllergyEntry } from "@/types/clinical";

const PER_PAGE = 20;

/** Flat view-model DataRow renders from — same "caller pre-flattens"
 * convention as vitals-tab.tsx's own VitalsRowView. allergen/reaction fall
 * back to the coded concept's resolved name when no free-text value was
 * given, and vice versa — exactly one of each pair is ever set (see
 * AllergyEntry's own doc comment). */
interface AllergyRowView {
  id: string;
  allergen: string;
  category: string;
  reaction?: string;
  severity?: string;
  clinical_status: string;
  onset_date?: string;
  comment?: string;
}

function toAllergyRowView(entry: AllergyEntry): AllergyRowView {
  return {
    id: String(entry.id),
    allergen: entry.allergen_name ?? entry.allergen_non_coded ?? "Unspecified",
    category: entry.category,
    reaction: entry.reaction_name ?? entry.reaction_non_coded,
    severity: entry.severity,
    clinical_status: entry.clinical_status,
    onset_date: entry.onset_date,
    comment: entry.comment,
  };
}

const allergyRowConfig: DataRowConfig<AllergyRowView> = {
  id: { hidden: true },
  allergen: { pinned: true, bold: true },
  category: { type: "badge", order: 1 },
  clinical_status: { type: "status", order: 2 },
  severity: { type: "status", label: "Severity", order: 3, additional: true },
  reaction: { label: "Reaction", order: 4, additional: true },
  onset_date: { type: "date", label: "Onset", order: 5, additional: true },
  comment: { additional: true },
};

interface AllergiesTabProps {
  patient: Patient;
  /** Registers this tab's own refresh with [id].tsx, which the header's
   * "Refresh" action fans out to whichever tab is currently active — same
   * pattern as vitals-tab.tsx's own onRegisterRefresh. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

export function AllergiesTab({
  patient,
  onRegisterRefresh,
}: AllergiesTabProps) {
  const allergies = useClinicalStore((s) => s.allergies);
  const allergiesOptions = useClinicalStore((s) => s.allergiesOptions);
  const fetchAllergies = useClinicalStore((s) => s.fetchAllergies);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function load(page = 1, per_page = PER_PAGE) {
    return fetchAllergies(patient.id, { page, per_page });
  }

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id]);

  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return load(1, allergiesOptions?.meta.per_page ?? PER_PAGE)
      .then(() => {})
      .finally(() => setRefreshing(false));
  }

  // Re-registers on every render so [id].tsx always holds this tab's latest
  // closure — a ref assignment is cheap enough to skip a dependency array.
  useEffect(() => {
    onRegisterRefresh?.("allergies", handleRefresh);
  });

  const listData: (AllergyEntry | null)[] = loading
    ? Array.from({ length: 4 }, () => null)
    : allergies;

  return (
    <ScreenLayoutFlashList<AllergyEntry | null>
      data={listData}
      keyExtractor={(a, i) => (a ? String(a.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      showBg={true}
      renderItem={({ item }) =>
        item ? (
          <DataRow<AllergyRowView>
            key={item.id}
            id={String(item.id)}
            data={toAllergyRowView(item)}
            config={allergyRowConfig}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={loading ? null : <EmptyTab label="Allergies" />}
      ListFooterComponent={
        <DataFooter
          meta={allergiesOptions?.meta}
          onPageChange={(page) =>
            load(page, allergiesOptions?.meta.per_page ?? PER_PAGE)
          }
          onPerPageChange={(perPage) => load(1, perPage)}
        />
      }
    />
  );
}
