import { useEffect, useState } from "react";
import { ScreenLayoutFlashList } from "@/components/screens/screen-layout-tabs";
import {
  DataRow,
  DataFooter,
  DataSkeletonRow,
  type DataRowConfig,
  type DataAction,
} from "@/components/ui/data";
import { EmptyTab } from "@/components/shared/empty-tab";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { useVisitsStore } from "@/store/visits-store";
import type { Patient } from "@/types/patients";
import type { ListOptions } from "@/types/api";
import type { EncounterDiagnosisEntry } from "@/types/visits";

const PER_PAGE = 20;

/** Flat view-model DataRow renders from — same "caller pre-flattens"
 * convention as conditions-tab.tsx's own ConditionRowView. diagnosis falls
 * back to the coded concept's resolved name when no free-text value was
 * given, and vice versa — exactly one of the pair is ever set (see
 * EncounterDiagnosisEntry's own doc comment). */
interface DiagnosisRowView {
  id: string;
  diagnosis: string;
  certainty: string;
  rank: string;
  severity?: string;
  diagnosed_at: string;
}

function toDiagnosisRowView(entry: EncounterDiagnosisEntry): DiagnosisRowView {
  return {
    id: String(entry.id),
    diagnosis:
      entry.diagnosis_name ?? entry.diagnosis_non_coded ?? "Unspecified",
    certainty: entry.certainty,
    rank: entry.rank,
    severity: entry.severity,
    diagnosed_at: entry.diagnosed_at,
  };
}

const diagnosisRowConfig: DataRowConfig<DiagnosisRowView> = {
  id: { hidden: true },
  diagnosis: { pinned: true, bold: true },
  certainty: { type: "status", order: 1 },
  rank: { type: "badge", order: 2, additional: true },
  severity: { type: "status", label: "Severity", order: 3, additional: true },
  diagnosed_at: { type: "datetime", label: "Diagnosed", order: 4 },
};

interface DiagnosesTabProps {
  patient: Patient;
  /** Registers this tab's own refresh with [id].tsx, which the header's
   * "Refresh" action fans out to whichever tab is currently active — same
   * pattern as conditions-tab.tsx's own onRegisterRefresh. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

export function DiagnosesTab({ patient, onRegisterRefresh }: DiagnosesTabProps) {
  const fetchPatientDiagnoses = useVisitsStore((s) => s.fetchPatientDiagnoses);
  const updateEncounterDiagnosis = useVisitsStore(
    (s) => s.updateEncounterDiagnosis,
  );
  const voidEncounterDiagnosis = useVisitsStore((s) => s.voidEncounterDiagnosis);

  const [diagnoses, setDiagnoses] = useState<EncounterDiagnosisEntry[]>([]);
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function load(page = 1, per_page = PER_PAGE) {
    return fetchPatientDiagnoses(patient.id, { page, per_page }).then((res) => {
      if (res.ok) {
        setDiagnoses(res.data.data);
        setListOptions(res.data.options);
      }
      return res;
    });
  }

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id]);

  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return load(1, listOptions?.meta.per_page ?? PER_PAGE)
      .then(() => {})
      .finally(() => setRefreshing(false));
  }

  // Re-registers on every render so [id].tsx always holds this tab's latest
  // closure — a ref assignment is cheap enough to skip a dependency array.
  useEffect(() => {
    onRegisterRefresh?.("diagnoses", handleRefresh);
  });

  // Mirrors visits-tab.tsx's own Actions shape — allergies/conditions don't
  // have row actions yet (not retrofitted here), but confirming a
  // provisional diagnosis and voiding an erroneous one are basic enough
  // clinical workflow to ship alongside this tab's first cut.
  //
  // DataAction's `hidden`/`disabled` are static, not per-row functions
  // (only label/icon/variant are) — so an already-confirmed row can't hide
  // this action outright. Instead the label/onPress adapt per row: already
  // confirmed reads "Confirmed" and does nothing, same as visits-tab.tsx's
  // "End visit"/"Start visit" toggling via label alone rather than hiding.
  const Actions: DataAction<DiagnosisRowView>[] = [
    {
      label: (data) =>
        data.certainty === "confirmed" ? "Confirmed" : "Confirm diagnosis",
      icon: "checkmark.circle",
      onPress: async (data) => {
        if (data.certainty === "confirmed") return;
        const res = await updateEncounterDiagnosis(Number(data.id), {
          certainty: "confirmed",
        });
        if (!res.ok) {
          toast.error("Couldn't confirm the diagnosis", {
            description: res.error,
            duration: 8000,
          });
          return;
        }
        handleRefresh();
      },
      primary: true,
    },
    {
      label: "Void",
      icon: "trash",
      variant: "destructive",
      onPress: (data) => {
        Alert.alert("Void this diagnosis?", "This can't be undone.", [
          { text: "Cancel", style: "cancel" },
          {
            text: "Void",
            style: "destructive",
            onPress: async () => {
              const res = await voidEncounterDiagnosis(Number(data.id));
              if (!res.ok) {
                toast.error("Couldn't void the diagnosis", {
                  description: res.error,
                  duration: 8000,
                });
                return;
              }
              handleRefresh();
            },
          },
        ]);
      },
    },
  ];

  const listData: (EncounterDiagnosisEntry | null)[] = loading
    ? Array.from({ length: 4 }, () => null)
    : diagnoses;

  return (
    <ScreenLayoutFlashList<EncounterDiagnosisEntry | null>
      data={listData}
      keyExtractor={(d, i) => (d ? String(d.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      showBg={true}
      renderItem={({ item }) =>
        item ? (
          <DataRow<DiagnosisRowView>
            key={item.id}
            id={String(item.id)}
            data={toDiagnosisRowView(item)}
            config={diagnosisRowConfig}
            actions={Actions}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={loading ? null : <EmptyTab label="Diagnoses" />}
      ListFooterComponent={
        <DataFooter
          meta={listOptions?.meta}
          onPageChange={(page) =>
            load(page, listOptions?.meta.per_page ?? PER_PAGE)
          }
          onPerPageChange={(perPage) => load(1, perPage)}
        />
      }
    />
  );
}
