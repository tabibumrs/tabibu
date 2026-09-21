import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { usePatientsStore } from "@/store/patients-store";
import { useVisitsStore } from "@/store/visits-store";
import { useReferenceStore } from "@/store/reference-store";
import { diff, enumOptions, stripBlank } from "@/lib/forms";
import {
  DataFlashList,
  DataInfoCard,
  DataRow,
  DataSkeletonRow,
} from "@/components/ui/data";
import type { DataRowConfig } from "@/components/ui/data";
import type { FieldOverrides } from "@/components/ui/dynamic-form";
import type { Patient, UpdatePatientRequest } from "@/types/patients";
import type { Encounter, Visit } from "@/types/visits";
import type { Sex } from "@/types/enums";
import { formatDate } from "@/lib/format";

/**
 * Identity + Contact Details are two cards bound to the *same* underlying
 * data (Person, plus Patient's own blood_group/allergy_status) — split by
 * `config`, not by data object, per DataInfoCard's own "one object, two
 * cards" convention. Both save through `PUT /patients/:id`
 * (`patients-store.ts`'s `updatePatient`), not `PUT /persons/:id` — that's
 * the one edit route this app uses for patient/person demographics (see
 * `types/patients.ts`'s own doc comment on `UpdatePatientRequest`).
 */
interface DemographicsView {
  given_name: string;
  middle_name: string;
  family_name: string;
  salutation: string;
  sex: Sex | "";
  /** DynamicForm's DatePicker needs a real Date — converted to/from the
   * backend's "YYYY-MM-DD" string only at the wire boundary, same as
   * register.tsx's own DemographicsDraft. */
  birthdate: Date | undefined;
  birthdate_estimated: boolean;
  blood_group: string;
  allergy_status: string;
}

interface ContactView {
  primary_phone: string;
  alt_phone: string;
  email: string;
}

function toDemographicsView(patient: Patient): DemographicsView {
  const p = patient.person;
  return {
    given_name: p.given_name ?? "",
    middle_name: p.middle_name ?? "",
    family_name: p.family_name ?? "",
    salutation: p.salutation ?? "",
    sex: p.sex,
    birthdate: p.birthdate ? new Date(p.birthdate) : undefined,
    birthdate_estimated: p.birthdate_estimated,
    blood_group: patient.blood_group ?? "",
    allergy_status: patient.allergy_status ?? "",
  };
}

function toContactView(patient: Patient): ContactView {
  const p = patient.person;
  return {
    primary_phone: p.primary_phone ?? "",
    alt_phone: p.alt_phone ?? "",
    email: p.email ?? "",
  };
}

function demographicsWireBody(v: DemographicsView): UpdatePatientRequest {
  return {
    given_name: v.given_name,
    middle_name: v.middle_name,
    family_name: v.family_name,
    salutation: v.salutation,
    sex: v.sex,
    birthdate: v.birthdate ? v.birthdate.toISOString().slice(0, 10) : "",
    birthdate_estimated: v.birthdate_estimated,
    blood_group: v.blood_group,
    allergy_status: v.allergy_status,
  };
}

const demographicsViewConfig: DataRowConfig<DemographicsView> = {
  middle_name: { hidden: true },
  salutation: { hidden: true },
  birthdate_estimated: { hidden: true },
  birthdate: {
    // Built-in "date" formatting expects a string (DataRow's own
    // convention) — this model's birthdate is a Date (DynamicForm's edit
    // mode needs that), so it's formatted directly here instead.
    format: (value) => (
      <Text className="text-sm text-foreground">
        {value instanceof Date ? formatDate(value.toISOString()) : "—"}
      </Text>
    ),
  },
};

const contactViewConfig: DataRowConfig<ContactView> = {};

/** Compact row view-models for the two "Recent X" cards below — each tab
 * owns its own flattened view this same way (see visits-tab.tsx's own
 * VisitRowView/toVisitRowView, vitals-tab.tsx's VitalsRowView/
 * toVitalsRowView), rather than importing another tab's fuller config. */
interface RecentVisitRow {
  id: string;
  visit_type: string;
  status: string;
  date_started: string;
}

function toRecentVisitRow(
  visit: Visit,
  visitTypes: { id: number; name: string }[],
): RecentVisitRow {
  const type = visitTypes.find((t) => t.id === visit.visit_type_id);
  return {
    id: String(visit.id),
    visit_type: type?.name ?? "Visit",
    status: visit.status,
    date_started: visit.date_started,
  };
}

const recentVisitRowConfig: DataRowConfig<RecentVisitRow> = {
  id: { hidden: true },
  visit_type: { pinned: true, bold: true },
  date_started: { type: "datetime", order: 1 },
  status: { type: "status", order: 2 },
};

interface RecentEncounterRow {
  id: string;
  encounter_type: string;
  status: string;
  encounter_datetime: string;
}

function toRecentEncounterRow(
  encounter: Encounter,
  encounterTypes: { id: number; name: string }[],
): RecentEncounterRow {
  const type = encounterTypes.find(
    (t) => t.id === encounter.encounter_type_id,
  );
  return {
    id: String(encounter.id),
    encounter_type: type?.name ?? "Encounter",
    status: encounter.status,
    encounter_datetime: encounter.encounter_datetime,
  };
}

const recentEncounterRowConfig: DataRowConfig<RecentEncounterRow> = {
  id: { hidden: true },
  encounter_type: { pinned: true, bold: true },
  encounter_datetime: { type: "datetime", order: 1 },
  status: { type: "status", order: 2 },
};

interface SummaryTabProps {
  patient: Patient;
  /** Registers this tab's own refresh with [id].tsx, which the header's
   * "Refresh" action fans out to whichever tab is currently active — same
   * pattern as patients/index.tsx's own registerRefresh. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
  /** Fired with the fresh Patient a successful save returns — [id].tsx owns
   * `patient` (this tab only receives it as a prop), so a save here would
   * otherwise leave that screen showing stale values until a manual
   * refetch. */
  onPatientChange?: (patient: Patient) => void;
}

export function SummaryTab({
  patient,
  onRegisterRefresh,
  onPatientChange,
}: SummaryTabProps) {
  const updatePatient = usePatientsStore((s) => s.updatePatient);
  const fetchVisits = useVisitsStore((s) => s.fetchVisits);
  const fetchEncounters = useVisitsStore((s) => s.fetchEncounters);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const encounterTypes = useReferenceStore((s) => s.encounterTypes);
  const enums = useReferenceStore((s) => s.enums);

  const [demographicsSaved, setDemographicsSaved] =
    useState<UpdatePatientRequest>(() =>
      demographicsWireBody(toDemographicsView(patient)),
    );
  const [contactSaved, setContactSaved] = useState<UpdatePatientRequest>(() =>
    toContactView(patient),
  );
  const [savingDemographics, setSavingDemographics] = useState(false);
  const [savingContact, setSavingContact] = useState(false);

  const [visits, setVisits] = useState<Visit[]>([]);
  const [loadingVisits, setLoadingVisits] = useState(true);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [loadingEncounters, setLoadingEncounters] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // `showLoading` defaults on so the mount fetch shows the "Loading…" text
  // inside the Recent Visits/Recent Encounters cards; pull-to-refresh (and
  // the header's "Refresh" action) opt out since they have their own
  // refresh indicator.
  function loadVisits(showLoading = true) {
    if (showLoading) setLoadingVisits(true);
    return fetchVisits({ patient_id: patient.id, per_page: 3 })
      .then((res) => {
        if (res.ok) setVisits(res.data.data);
      })
      .finally(() => {
        if (showLoading) setLoadingVisits(false);
      });
  }

  function loadEncounters(showLoading = true) {
    if (showLoading) setLoadingEncounters(true);
    return fetchEncounters({ patient_id: patient.id, per_page: 3 })
      .then((res) => {
        if (res.ok) setEncounters(res.data.data);
      })
      .finally(() => {
        if (showLoading) setLoadingEncounters(false);
      });
  }

  useEffect(() => {
    loadVisits();
    loadEncounters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id]);

  // The Identity/Contact cards derive straight from the `patient` prop
  // (owned/fetched by [id].tsx, not this tab) — refreshing here only
  // re-fetches what this tab itself owns: Recent Visits/Recent Encounters.
  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return Promise.all([loadVisits(false), loadEncounters(false)])
      .then(() => {})
      .finally(() => setRefreshing(false));
  }

  // Re-registers on every render so [id].tsx always holds this tab's latest
  // closure — a ref assignment is cheap enough to skip a dependency array.
  useEffect(() => {
    onRegisterRefresh?.("summary", handleRefresh);
  });

  const demographicsEditConfig: FieldOverrides<DemographicsView> = {
    given_name: { label: "First name", required: true, half: true, order: 1 },
    family_name: { label: "Family name", required: true, half: true, order: 2 },
    middle_name: { half: true, order: 3 },
    salutation: { half: true, order: 4, placeholder: "e.g. Mr, Mrs, Dr" },
    sex: {
      type: "select",
      required: true,
      half: true,
      order: 5,
      placeholder: "Select…",
      options: enumOptions(enums.sex ?? []),
    },
    birthdate: { type: "date", half: true, order: 6, max: new Date() },
    birthdate_estimated: {
      type: "checkbox",
      order: 7,
      label: "Date of birth is estimated",
    },
    blood_group: {
      type: "select",
      half: true,
      order: 8,
      placeholder: "Unknown",
      options: enumOptions(enums.blood_group ?? []),
    },
    allergy_status: {
      label: "Allergies",
      half: true,
      order: 9,
      placeholder: "e.g. No known allergies",
    },
  };

  const contactEditConfig: FieldOverrides<ContactView> = {
    primary_phone: { type: "phone", label: "Phone", parser: "phone" },
    alt_phone: { type: "phone", label: "Alternate phone", parser: "phone" },
    email: { parser: "email" },
  };

  async function saveDemographics(updated: DemographicsView) {
    const nextBody = demographicsWireBody(updated);
    const changed = diff(demographicsSaved, nextBody);
    if (Object.keys(changed).length === 0) return;
    setSavingDemographics(true);
    const res = await updatePatient(patient.id, stripBlank(changed));
    setSavingDemographics(false);
    if (res.ok) {
      setDemographicsSaved(nextBody);
      onPatientChange?.(res.data);
    }
  }

  async function saveContact(updated: ContactView) {
    const changed = diff(contactSaved, updated);
    if (Object.keys(changed).length === 0) return;
    setSavingContact(true);
    const res = await updatePatient(patient.id, stripBlank(changed));
    setSavingContact(false);
    if (res.ok) {
      setContactSaved(updated);
      onPatientChange?.(res.data);
    }
  }

  return (
    <ScreenLayoutScrollView refreshing={refreshing} onRefresh={handleRefresh}>
      <View className="gap-4">
        <DataInfoCard<DemographicsView>
          title="Identity"
          icon="person.fill"
          data={toDemographicsView(patient)}
          config={demographicsViewConfig}
          editConfig={demographicsEditConfig}
          onSave={saveDemographics}
          saving={savingDemographics}
        />

        <DataInfoCard<ContactView>
          title="Contact Details"
          icon="phone.fill"
          data={toContactView(patient)}
          config={contactViewConfig}
          editConfig={contactEditConfig}
          onSave={saveContact}
          saving={savingContact}
        />

        <DataInfoCard<Patient>
          title="Recent Visits"
          icon="doc.text"
          data={patient}
        >
          {loadingVisits ? (
            <View className="gap-2">
              <DataSkeletonRow fields={2} />
              <DataSkeletonRow fields={2} />
            </View>
          ) : visits.length === 0 ? (
            <Text className="text-sm text-muted-foreground">
              No visits recorded yet.
            </Text>
          ) : (
            <DataFlashList<Visit>
              data={visits}
              keyExtractor={(v) => String(v.id)}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <DataRow<RecentVisitRow>
                  key={item.id}
                  id={String(item.id)}
                  data={toRecentVisitRow(item, visitTypes)}
                  config={recentVisitRowConfig}
                />
              )}
            />
          )}
        </DataInfoCard>

        <DataInfoCard<Patient>
          title="Recent Encounters"
          icon="stethoscope"
          data={patient}
        >
          {loadingEncounters ? (
            <View className="gap-2">
              <DataSkeletonRow fields={2} />
              <DataSkeletonRow fields={2} />
            </View>
          ) : encounters.length === 0 ? (
            <Text className="text-sm text-muted-foreground">
              No encounters recorded yet.
            </Text>
          ) : (
            <DataFlashList<Encounter>
              data={encounters}
              keyExtractor={(e) => String(e.id)}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <DataRow<RecentEncounterRow>
                  key={item.id}
                  id={String(item.id)}
                  data={toRecentEncounterRow(item, encounterTypes)}
                  config={recentEncounterRowConfig}
                />
              )}
            />
          )}
        </DataInfoCard>
      </View>
    </ScreenLayoutScrollView>
  );
}
