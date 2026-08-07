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
import type { Visit } from "@/types/visits";

const PER_PAGE = 10;

/** Flat view-model DataRow renders from — same "caller pre-flattens"
 * convention as patients/index.tsx's own toPatientRowData. visit_type is
 * resolved from visit_type_id via the reference-store catalog since Visit
 * itself only carries the id. */
interface VisitRowView {
  id: string;
  visit_type: string;
  status: string;
  care_setting: string;
  date_started: string;
  payment_type?: string;
}

function toVisitRowView(
  visit: Visit,
  visitTypes: { id: number; name: string }[],
): VisitRowView {
  const type = visitTypes.find((t) => t.id === visit.visit_type_id);
  return {
    id: String(visit.id),
    visit_type: type?.name ?? "Visit",
    status: visit.status,
    care_setting: visit.care_setting,
    date_started: visit.date_started,
    payment_type: visit.payment_type,
  };
}

const visitRowConfig: DataRowConfig<VisitRowView> = {
  id: { hidden: true },
  visit_type: { pinned: true, bold: true },
  date_started: { type: "datetime", order: 1 },
  status: { type: "status", order: 2 },
  care_setting: { type: "badge", label: "Setting", order: 3 },
  payment_type: { additional: true },
};

interface VisitsTabProps {
  patient: Patient;
  /** Reports this tab's fetched catalog (GET /visits' own filters/
   * sort_fields) up to [id].tsx, which builds config.filters.visits from it
   * — same "child fetches, parent builds the sheet config" split as
   * patients/index.tsx's own Patients()/onListOptions. */
  onListOptions?: (options: ListOptions) => void;
}

export function VisitsTab({ patient, onListOptions }: VisitsTabProps) {
  const { md } = useBreakpoint();
  const ctx = useScreenLayout();
  const fetchVisits = useVisitsStore((s) => s.fetchVisits);
  const visitTypes = useReferenceStore((s) => s.visitTypes);

  // patient_id is a fixed baseline this tab always implies (never
  // user-editable — hidden in [id].tsx's fieldOverrides); whatever's applied
  // via the filter sheet for the "visits" tab layers on top, same shape as
  // patients/index.tsx's own appliedFilters.
  const appliedFilters = useMemo(
    () => ({ patient_id: patient.id, ...ctx.filterValues["visits"] }),
    [patient.id, ctx.filterValues["visits"]],
  );

  const [visits, setVisits] = useState<Visit[]>([]);
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function load(page = 1, per_page = PER_PAGE) {
    return fetchVisits({ ...appliedFilters, page, per_page }).then((res) => {
      if (res.ok) {
        setVisits(res.data.data);
        setListOptions(res.data.options);
        onListOptions?.(res.data.options);
      }
    });
  }

  // Refetches (from page 1) whenever the applied filters actually change —
  // not on every render, matching patients/index.tsx's own effect shape.
  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id, appliedFilters]);

  function handleRefresh() {
    setRefreshing(true);
    load(1, listOptions?.meta.per_page ?? PER_PAGE).finally(() =>
      setRefreshing(false),
    );
  }

  const listData: (Visit | null)[] = loading
    ? Array.from({ length: md ? 6 : 4 }, () => null)
    : visits;

  return (
    <ScreenLayoutFlashList<Visit | null>
      data={listData}
      keyExtractor={(v, i) => (v ? String(v.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) =>
        item ? (
          <DataRow<VisitRowView>
            key={item.id}
            id={String(item.id)}
            data={toVisitRowView(item, visitTypes)}
            config={visitRowConfig}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={
        loading ? null : (
          <View className="items-center py-10">
            <Text className="text-sm text-muted-foreground">
              No visits recorded yet.
            </Text>
          </View>
        )
      }
      ListFooterComponent={
        <DataFooter
          meta={listOptions?.meta}
          onPageChange={(page) => load(page, listOptions?.meta.per_page ?? PER_PAGE)}
          onPerPageChange={(perPage) => load(1, perPage)}
        />
      }
    />
  );
}
