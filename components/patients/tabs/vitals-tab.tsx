import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import {
  DataRow,
  DataFlashList,
  DataFooter,
  DataSkeletonRow,
  type DataRowConfig,
} from "@/components/ui/data";
import { EmptyTab } from "@/components/shared/empty-tab";
import { Skeleton } from "@/components/ui/skeleton";
import { useClinicalStore } from "@/store/clinical-store";
import { VitalsSummary } from "./vitals-summary";
import type { Patient } from "@/types/patients";
import type { VitalsEntry, VitalObservation } from "@/types/clinical";

const PER_PAGE = 10;

/** Flat view-model DataRow renders from — one row per recorded vitals-taking
 * event (obs-group), same "caller pre-flattens" convention as
 * patients/index.tsx's own toPatientRowData. `readings` goes through
 * DataRow's `object` field type so each named observation gets a clean
 * label:value cell in the row's expandable section, instead of the raw
 * concept_uuid/value_numeric API field names leaking into the UI. */
interface VitalsRowView {
  id: string;
  recorded_at: string;
  summary: string;
  readings: Record<string, string>;
}

function formatReading(v: VitalObservation): string {
  return `${v.value_numeric}${v.units ? ` ${v.units}` : ""}`;
}

function toVitalsRowView(entry: VitalsEntry): VitalsRowView {
  const readings: Record<string, string> = {};
  for (const v of entry.vitals) readings[v.name] = formatReading(v);
  return {
    id: String(entry.obs_group_id),
    recorded_at: entry.obs_datetime,
    summary: entry.vitals
      .map((v) => `${v.name} ${formatReading(v)}`)
      .join(" · "),
    readings,
  };
}

const vitalsRowConfig: DataRowConfig<VitalsRowView> = {
  id: { hidden: true },
  recorded_at: { type: "datetime", pinned: true, bold: true },
  summary: { pinned: true },
  readings: {
    type: "object",
    additional: true,
    sectionTitle: "Readings",
    columns: 2,
  },
};

interface VitalsTabProps {
  patient: Patient;
  /** Registers this tab's own refresh with [id].tsx, which the header's
   * "Refresh" action fans out to whichever tab is currently active — same
   * pattern as patients/index.tsx's own registerRefresh. Promise-returning
   * is what lets the header know when to stop spinning. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

export function VitalsTab({ patient, onRegisterRefresh }: VitalsTabProps) {
  const entries = useClinicalStore((s) => s.entries);
  const vitalsOptions = useClinicalStore((s) => s.vitalsOptions);
  const fetchVitals = useClinicalStore((s) => s.fetchVitals);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function load(page = 1, per_page = PER_PAGE) {
    return fetchVitals({ patient_id: patient.id, page, per_page });
  }

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id]);

  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return load(1, vitalsOptions?.meta.per_page ?? PER_PAGE)
      .then(() => {})
      .finally(() => setRefreshing(false));
  }

  // Re-registers on every render so [id].tsx always holds this tab's latest
  // closure — a ref assignment is cheap enough to skip a dependency array.
  useEffect(() => {
    onRegisterRefresh?.("vitals", handleRefresh);
  });

  const latest = entries[0] as VitalsEntry | undefined;
  const rows = useMemo(() => entries.map(toVitalsRowView), [entries]);
  const listData: (VitalsRowView | null)[] = loading
    ? Array.from({ length: 4 }, () => null)
    : rows;

  return (
    <ScreenLayoutScrollView refreshing={refreshing} onRefresh={handleRefresh}>
      <View className="gap-4">
        {loading ? (
          <View className="gap-3">
            {[0, 1].map((r) => (
              <View key={r} className="flex-row gap-3">
                <Skeleton className="h-[150px] flex-1 rounded-3xl" />
                <Skeleton className="h-[150px] flex-1 rounded-3xl" />
              </View>
            ))}
          </View>
        ) : latest && latest.vitals.length > 0 ? (
          <VitalsSummary entry={latest} />
        ) : null}

        {!loading && rows.length === 0 ? (
          <EmptyTab label="Vitals" />
        ) : (
          <View className="gap-2">
            <Text className="px-1 text-lg font-semibold text-foreground">
              History
            </Text>
            <View className="overflow-hidden rounded-3xl bg-card border-continuous">
              <DataFlashList<VitalsRowView | null>
                data={listData}
                keyExtractor={(r, i) => (r ? r.id : `skeleton-${i}`)}
                scrollEnabled={false}
                renderItem={({ item }) =>
                  item ? (
                    <DataRow<VitalsRowView>
                      key={item.id}
                      id={item.id}
                      data={item}
                      config={vitalsRowConfig}
                    />
                  ) : (
                    <DataSkeletonRow />
                  )
                }
                ListFooterComponent={
                  <DataFooter
                    meta={vitalsOptions?.meta}
                    onPageChange={(page) =>
                      load(page, vitalsOptions?.meta.per_page ?? PER_PAGE)
                    }
                    onPerPageChange={(perPage) => load(1, perPage)}
                  />
                }
              />
            </View>
          </View>
        )}
      </View>
    </ScreenLayoutScrollView>
  );
}
