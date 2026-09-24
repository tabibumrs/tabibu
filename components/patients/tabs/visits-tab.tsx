import { useEffect, useMemo, useState } from "react";
import { ScreenLayoutFlashList } from "@/components/screens/screen-layout-tabs";
import { useScreenLayout } from "@/components/screens/screen-layout";
import {
  DataRow,
  DataFooter,
  DataSkeletonRow,
  type DataRowConfig,
  DataAction,
} from "@/components/ui/data";
import { EmptyTab } from "@/components/shared/empty-tab";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { forms } from "@/lib/forms/runtime";
import { useVisitsStore } from "@/store/visits-store";
import { useReferenceStore } from "@/store/reference-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import type { Patient } from "@/types/patients";
import type { ListOptions } from "@/types/api";
import type { Visit } from "@/types/visits";

const PER_PAGE = 20;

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
  /** Registers this tab's own refresh with [id].tsx, which the header's
   * "Refresh" action fans out to whichever tab is currently active — same
   * pattern as patients/index.tsx's own registerRefresh. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

export function VisitsTab({
  patient,
  onListOptions,
  onRegisterRefresh,
}: VisitsTabProps) {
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

  // `showLoading` defaults on so every direct caller (mount, DataFooter's
  // onPageChange/onPerPageChange) gets skeleton-swap feedback — pull-to
  // refresh opts out since it already has its own `refreshing` spinner and
  // toggling `loading` too would flicker the list to skeleton rows
  // underneath it.
  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchVisits({ ...appliedFilters, page, per_page })
      .then((res) => {
        if (res.ok) {
          setVisits(res.data.data);
          setListOptions(res.data.options);
          onListOptions?.(res.data.options);
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  // Refetches (from page 1) whenever the applied filters actually change —
  // not on every render, matching patients/index.tsx's own effect shape.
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
    onRegisterRefresh?.("visits", handleRefresh);
  });

  const listData: (Visit | null)[] = loading
    ? Array.from({ length: md ? 6 : 4 }, () => null)
    : visits;

  const updateVisit = useVisitsStore((s) => s.updateVisit);

  // Same three actions as app/(tabs)/visits/index.tsx's all-visits screen —
  // patient_id is closed over from this tab's own props rather than carried
  // on VisitRowView, since every row here already belongs to `patient`.
  const Actions: DataAction<VisitRowView>[] = [
    {
      label: (data) => (data.status === "active" ? "End visit" : "Start visit"),
      icon: (data) => (data.status === "active" ? "xmark.circle" : "play.circle"),
      onPress: (data) => {
        if (data.status !== "active") {
          forms.open("visits.start-visit", { patientId: patient.id });
          return;
        }
        Alert.alert("End this visit?", "This closes the visit.", [
          { text: "Cancel", style: "cancel" },
          {
            text: "End Visit",
            style: "destructive",
            onPress: async () => {
              const res = await updateVisit(Number(data.id), { status: "closed" });
              if (!res.ok) {
                toast.error("Couldn't end the visit", {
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
      primary: true,
      variant: (data) => (data.status === "active" ? "destructive" : "default"),
    },
    {
      label: "Change department",
      icon: "building.2",
      onPress: (data) =>
        forms.open("visits.change-department", { visitId: data.id }),
    },
    {
      label: "Change priority",
      icon: "flag",
      onPress: (data) =>
        forms.open("patients.change-queue-priority", {
          visitId: data.id,
          patientId: patient.id,
        }),
    },
  ];

  return (
    <ScreenLayoutFlashList<Visit | null>
      data={listData}
      keyExtractor={(v, i) => (v ? String(v.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      showBg={true}
      renderItem={({ item }) =>
        item ? (
          <DataRow<VisitRowView>
            key={item.id}
            id={String(item.id)}
            data={toVisitRowView(item, visitTypes)}
            config={visitRowConfig}
            actions={Actions}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={loading ? null : <EmptyTab label="Visits" />}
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
