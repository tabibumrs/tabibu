import { useEffect, useMemo, useState } from "react";
import { View, Text } from "react-native";
import { ScreenLayoutFlashList } from "@/components/screens/screen-layout-tabs";
import { useScreenLayout } from "@/components/screens/screen-layout";
import {
  DataRow,
  DataFooter,
  DataSkeletonRow,
  type DataRowConfig,
} from "@/components/ui/data";
import { useVisitsStore } from "@/store/visits-store";
import { useReferenceStore } from "@/store/reference-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import type { Patient } from "@/types/patients";
import type { ListOptions } from "@/types/api";
import type { Encounter } from "@/types/visits";

const PER_PAGE = 20;

/** Flat view-model DataRow renders from — same "caller pre-flattens"
 * convention as visits-tab.tsx's own toVisitRowView. encounter_type is
 * resolved from encounter_type_id via the reference-store catalog since
 * Encounter itself only carries the id. */
interface EncounterRowView {
  id: string;
  encounter_type: string;
  status: string;
  encounter_datetime: string;
  chief_complaint?: string;
}

function toEncounterRowView(
  encounter: Encounter,
  encounterTypes: { id: number; name: string }[],
): EncounterRowView {
  const type = encounterTypes.find(
    (t) => t.id === encounter.encounter_type_id,
  );
  return {
    id: String(encounter.id),
    encounter_type: type?.name ?? "Encounter",
    status: encounter.status,
    encounter_datetime: encounter.encounter_datetime,
    chief_complaint: encounter.chief_complaint,
  };
}

const encounterRowConfig: DataRowConfig<EncounterRowView> = {
  id: { hidden: true },
  encounter_type: { pinned: true, bold: true },
  encounter_datetime: { type: "datetime", order: 1 },
  status: { type: "status", order: 2 },
  chief_complaint: { additional: true },
};

interface EncountersTabProps {
  patient: Patient;
  /** Reports this tab's fetched catalog (GET /encounters' own filters/
   * sort_fields) up to [id].tsx, which builds config.filters.encounters
   * from it — same pattern as visits-tab.tsx's own onListOptions. */
  onListOptions?: (options: ListOptions) => void;
  /** Registers this tab's own refresh with [id].tsx, which the header's
   * "Refresh" action fans out to whichever tab is currently active — same
   * pattern as visits-tab.tsx's own onRegisterRefresh. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

export function EncountersTab({
  patient,
  onListOptions,
  onRegisterRefresh,
}: EncountersTabProps) {
  const { md } = useBreakpoint();
  const ctx = useScreenLayout();
  const fetchEncounters = useVisitsStore((s) => s.fetchEncounters);
  const encounterTypes = useReferenceStore((s) => s.encounterTypes);

  // patient_id is a fixed baseline this tab always implies (never
  // user-editable — hidden in [id].tsx's fieldOverrides); whatever's applied
  // via the filter sheet for the "encounters" tab layers on top, same shape
  // as visits-tab.tsx's own appliedFilters.
  const appliedFilters = useMemo(
    () => ({ patient_id: patient.id, ...ctx.filterValues["encounters"] }),
    [patient.id, ctx.filterValues["encounters"]],
  );

  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // `showLoading` defaults on so every direct caller (mount, DataFooter's
  // onPageChange/onPerPageChange) gets skeleton-swap feedback — pull-to
  // refresh opts out since it already has its own `refreshing` spinner and
  // toggling `loading` too would flicker the list to skeleton rows
  // underneath it.
  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchEncounters({ ...appliedFilters, page, per_page })
      .then((res) => {
        if (res.ok) {
          setEncounters(res.data.data);
          setListOptions(res.data.options);
          onListOptions?.(res.data.options);
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  // Refetches (from page 1) whenever the applied filters actually change —
  // not on every render, matching visits-tab.tsx's own effect shape.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id, appliedFilters]);

  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return load(1, listOptions?.meta.per_page ?? PER_PAGE, false).finally(() =>
      setRefreshing(false),
    );
  }

  // Re-registers on every render so [id].tsx always holds this tab's latest
  // closure — a ref assignment is cheap enough to skip a dependency array.
  useEffect(() => {
    onRegisterRefresh?.("encounters", handleRefresh);
  });

  const listData: (Encounter | null)[] = loading
    ? Array.from({ length: md ? 6 : 4 }, () => null)
    : encounters;

  return (
    <ScreenLayoutFlashList<Encounter | null>
      data={listData}
      keyExtractor={(e, i) => (e ? String(e.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      showBg={true}
      renderItem={({ item }) =>
        item ? (
          <DataRow<EncounterRowView>
            key={item.id}
            id={String(item.id)}
            data={toEncounterRowView(item, encounterTypes)}
            config={encounterRowConfig}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={
        loading ? null : (
          <View className="items-center py-10">
            <Text className="text-sm text-muted-foreground">
              No encounters recorded yet.
            </Text>
          </View>
        )
      }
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
