import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { Button } from "@/components/ui/button";
import { DataRow, DataSkeletonRow, type DataRowConfig } from "@/components/ui/data";
import { usePrivilege } from "@/hooks/use-privilege";
import { forms } from "@/lib/forms/runtime";
import { sheets } from "@/lib/sheets/runtime";
import { useClinicalStore } from "@/store/clinical-store";
import type { ClinicalDocumentEntry } from "@/types/clinical";
import type { Patient } from "@/types/patients";

interface DocumentRowView {
  id: string;
  title: string;
  type?: string;
  status: string;
  created_at: string;
}

const config: DataRowConfig<DocumentRowView> = {
  id: { hidden: true },
  title: { pinned: true, bold: true },
  type: { pinned: true },
  status: { type: "status", order: 1 },
  created_at: { type: "datetime", label: "Written", order: 2 },
};

/** The chart's Notes & reports tab — clinical documents, newest first. */
export function DocumentsTab({
  patient,
  onRegisterRefresh,
}: {
  patient: Patient;
  onRegisterRefresh?: (tabId: string, fn: () => Promise<void>) => void;
}) {
  const fetchDocuments = useClinicalStore((s) => s.fetchDocuments);
  const canWrite = usePrivilege("clinical:write");
  const [docs, setDocs] = useState<ClinicalDocumentEntry[] | null>(null);

  const load = useCallback(async () => {
    const res = await fetchDocuments(patient.id, { per_page: 50 });
    if (res.ok) setDocs(res.data.data ?? []);
  }, [fetchDocuments, patient.id]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    onRegisterRefresh?.("documents", load);
  });

  return (
    <ScreenLayoutScrollView>
      <View className="gap-3 pb-8 pt-2">
        {canWrite ? (
          <View className="flex-row">
            <Button variant="secondary" onPress={() => forms.open("clinical.create-document", { patientId: patient.id })}>
              New note or report
            </Button>
          </View>
        ) : null}
        {docs == null ? (
          <>
            <DataSkeletonRow />
            <DataSkeletonRow />
          </>
        ) : docs.length === 0 ? (
          <Text className="text-sm text-muted-foreground">No notes or reports yet.</Text>
        ) : (
          <View className="gap-1">
            {docs.map((d) => (
              <DataRow<DocumentRowView>
                key={d.id}
                id={String(d.id)}
                data={{
                  id: String(d.id),
                  title: d.title || d.concept_type_name || "Document",
                  type: d.title ? d.concept_type_name : undefined,
                  status: d.status,
                  created_at: d.created_at,
                }}
                config={config}
                onPress={() => sheets.open("clinical.document", { documentId: String(d.id) })}
              />
            ))}
          </View>
        )}
      </View>
    </ScreenLayoutScrollView>
  );
}
