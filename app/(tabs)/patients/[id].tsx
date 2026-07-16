import { useMemo, useState, type ReactNode } from "react";
import { View, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenLayout } from "@/components/screens/screen-layout";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { PatientHeaderCard } from "@/components/patients/patient-header-card";
import { Avatar } from "@/components/ui/avatar";
import { RecordVitalsModal } from "@/components/clinical/record-vitals-modal";
import { PatientWorkspace } from "@/components/patients/workspace/patient-workspace";
import { useWorkspaceStore } from "@/store/workspace-store";
import { StatusPill } from "@/components/ui/status-pill";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { usePatientsStore, type ClinicPatient } from "@/store/patients-store";
import { useOrdersStore, type ClinicalOrder } from "@/store/orders-store";
import { useClinicalStore, type VitalsRecord } from "@/store/clinical-store";
import { formatDate, fullName, ageFromBirthdate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useThemeColor } from "@/hooks/use-theme-color";

const TABS = [
  { id: "summary", label: "Summary" },
  { id: "vitals", label: "Vitals & Biometrics" },
  { id: "medications", label: "Medications" },
  { id: "orders", label: "Orders" },
  { id: "results", label: "Results" },
  { id: "visits", label: "Visits" },
  { id: "allergies", label: "Allergies" },
  { id: "conditions", label: "Conditions" },
  { id: "immunizations", label: "Immunizations" },
  { id: "attachments", label: "Attachments" },
  { id: "programs", label: "Programs" },
  { id: "appointments", label: "Appointments" },
  { id: "billing", label: "Billing" },
];

const NOT_FOUND_CONFIG: ScreenLayoutConfig = {
  module: "patients",
  title: "Patient",
};

/** Compact persistent strip in the hero showing key patient identity facts. */
function PatientBioStrip({ patient }: { patient: ClinicPatient }) {
  const age = ageFromBirthdate(patient.birthdate);
  const sexLabel =
    patient.sex === "male"
      ? "Male"
      : patient.sex === "female"
        ? "Female"
        : "Other";

  const facts = [
    patient.mrn,
    patient.birthdate
      ? `DOB ${formatDate(patient.birthdate)}${age !== null ? ` (${age} yrs)` : ""}`
      : null,
    sexLabel,
    patient.phone ?? null,
  ].filter(Boolean) as string[];

  return (
    <View className="flex-row items-center gap-3 pb-2 pt-1">
      <Avatar given={patient.givenName} family={patient.familyName} size={36} />
      <View className="flex-1 min-w-0">
        <View className="flex flex-col md:flex-row flex-wrap gap-x-2 gap-y-0.5">
          {facts.map((f, i) => (
            <View key={f} className="flex-row items-center gap-2">
              {i > 0 ? (
                <View className="h-3 w-px bg-border hidden md:block" />
              ) : null}
              <Text
                className={cn(
                  "text-xs",
                  i === 0
                    ? "font-mono font-semibold text-primary"
                    : "text-muted-foreground",
                )}
                numberOfLines={1}
              >
                {f}
              </Text>
            </View>
          ))}
        </View>
        {patient.complaint ? (
          <Text
            className="mt-0.5 text-xs text-muted-foreground"
            numberOfLines={1}
          >
            {patient.complaint}
          </Text>
        ) : null}
      </View>
      {patient.hasActiveVisit ? (
        <View className="rounded-full bg-success-soft px-2.5 py-1">
          <Text className="text-[10px] font-semibold text-success">
            Visit active
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default function PatientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const patient = usePatientsStore((s) => s.patients.find((p) => p.id === id));
  const setActions = useWorkspaceStore((s) => s.setActions);
  const { md } = useBreakpoint();

  if (!patient) {
    return (
      <ScreenLayout config={NOT_FOUND_CONFIG}>
        <NotFound />
      </ScreenLayout>
    );
  }

  const config: ScreenLayoutConfig = {
    module: "patients",
    title: fullName(patient.givenName, patient.familyName),
    headerExtra: <PatientBioStrip patient={patient} />,
    headerExtraHeight: md ? 60 : 90,
    action: {
      label: "Actions",
      icon: "ellipsis",
      onPress: () => setActions(true),
    },
    tabs: TABS,
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenLayoutTabs config={config}>
        <ScreenTabs.Tab name="summary">
          <ScreenLayoutScrollView>
            <Summary />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="vitals">
          <ScreenLayoutScrollView>
            <Vitals />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="medications">
          <ScreenLayoutScrollView>
            <Orders kinds={["drug"]} empty="No active medications." />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="orders">
          <ScreenLayoutScrollView>
            <Orders kinds={["lab", "imaging"]} empty="No orders placed." />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="results">
          <ScreenLayoutScrollView>
            <Results />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="visits">
          <ScreenLayoutScrollView>
            <Visits />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="allergies">
          <ScreenLayoutScrollView>
            <EmptyTab label="Allergies" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="conditions">
          <ScreenLayoutScrollView>
            <EmptyTab label="Conditions" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="immunizations">
          <ScreenLayoutScrollView>
            <EmptyTab label="Immunizations" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="attachments">
          <ScreenLayoutScrollView>
            <EmptyTab label="Attachments" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="programs">
          <ScreenLayoutScrollView>
            <EmptyTab label="Programs" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="appointments">
          <ScreenLayoutScrollView>
            <EmptyTab label="Appointments" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="billing">
          <ScreenLayoutScrollView>
            <EmptyTab label="Billing" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
      </ScreenLayoutTabs>
      <PatientWorkspace patientId={patient.id} />
    </View>
  );
}

function NotFound() {
  return (
    <View className="items-center gap-3 px-4 py-16">
      <Text className="text-sm text-muted-foreground">Patient not found.</Text>
      <Button
        variant="outline"
        size="sm"
        className="rounded-full px-4"
        onPress={() => router.back()}
      >
        Go back
      </Button>
    </View>
  );
}

// ── Shared bits ──────────────────────────────────────────────────────────────

function Card({
  title,
  icon,
  children,
  action,
}: {
  title: string;
  icon?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const primaryColor = useThemeColor("primary");
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-5">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          {icon ? (
            <IconSymbol name={icon as any} size={16} color={primaryColor} />
          ) : null}
          <Text className="text-base font-semibold text-foreground">
            {title}
          </Text>
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <View className="gap-0.5">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-sm font-medium text-foreground">
        {value || "—"}
      </Text>
    </View>
  );
}

function EmptyTab({ label }: { label: string }) {
  return (
    <View className="items-center rounded-2xl border border-border bg-card px-4 py-12">
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <Text className="mt-1 text-sm text-muted-foreground">
        No records yet.
      </Text>
    </View>
  );
}

function usePatient() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return usePatientsStore((s) => s.patients.find((p) => p.id === id))!;
}

// ── Summary ──────────────────────────────────────────────────────────────────

function Summary() {
  const patient = usePatient();
  const { md } = useBreakpoint();
  const primaryColor = useThemeColor("primary");

  return (
    <View className="gap-4">
      <PatientHeaderCard
        patient={patient}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="h-9 min-h-0 rounded-full px-4"
            textClassName="text-sm"
            icon={<IconSymbol name="pencil" size={15} color={primaryColor} />}
          >
            Edit Info
          </Button>
        }
      />

      <View className={md ? "flex-row items-start gap-4" : "gap-4"}>
        <View className={md ? "flex-1 gap-4" : "gap-4"}>
          <Card title="Clinical Summary" icon="waveform.path.ecg">
            <View className="flex-row flex-wrap gap-x-12 gap-y-3">
              <Detail label="Primary Complaint" value={patient.complaint} />
              <Detail label="Referring Physician" value="None" />
              <Detail
                label="Last Visit"
                value={
                  patient.lastVisit ? formatDate(patient.lastVisit) : "Never"
                }
              />
            </View>
          </Card>
          <Card title="Recent Visits" icon="doc.text">
            {patient.lastVisit ? (
              <View className="gap-2 rounded-xl border border-border p-3">
                <View className="flex-row items-center justify-between">
                  <Text className="font-semibold text-foreground">
                    {patient.complaint ?? "Consultation"}
                  </Text>
                  <StatusPill status="completed" size="sm" />
                </View>
                <Text className="text-xs text-muted-foreground">
                  {formatDate(patient.lastVisit)} · Dr. James Wilson
                </Text>
              </View>
            ) : (
              <Text className="text-sm text-muted-foreground">
                No visits recorded yet.
              </Text>
            )}
          </Card>
        </View>
        <View className={md ? "w-80" : ""}>
          <Card title="Contact Details">
            <View className="gap-3">
              <Detail label="Phone" value={patient.phone} />
              <Detail label="Email" value={patient.email} />
              <Detail label="Address" value={patient.address} />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}

// ── Vitals & Biometrics ──────────────────────────────────────────────────────

function bmi(rec: VitalsRecord): string {
  const w = parseFloat(rec.weight ?? "");
  const h = parseFloat(rec.height ?? "");
  if (!w || !h) return "—";
  return (w / (h / 100) ** 2).toFixed(1);
}

function StatBox({
  label,
  value,
  unit,
  tone,
}: {
  label: string;
  value?: string;
  unit?: string;
  tone?: "danger" | "warning";
}) {
  const box =
    tone === "danger"
      ? "border-danger bg-danger-soft"
      : tone === "warning"
        ? "border-warning bg-warning-soft"
        : "border-transparent";
  return (
    <View className={`min-w-24 gap-0.5 rounded-lg border py-2 ${box}`}>
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-base font-bold text-foreground">
        {value ?? "--"}
        {value && unit ? (
          <Text className="text-xs font-normal text-muted-foreground">
            {" "}
            {unit}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}

function tempTone(t?: string): "danger" | "warning" | undefined {
  const v = parseFloat(t ?? "");
  if (!v) return undefined;
  if (v >= 38) return "danger";
  if (v >= 37.5) return "warning";
  return undefined;
}

function Vitals() {
  const patient = usePatient();
  const records = useClinicalStore((s) => s.vitals);
  const [open, setOpen] = useState(false);
  const primaryColor = useThemeColor("primary");

  const list = useMemo(
    () =>
      records
        .filter((r) => r.patientId === patient.id)
        .sort((a, b) => b.recordedAt - a.recordedAt),
    [records, patient.id],
  );
  const latest = list[0];

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap gap-2 rounded-2xl border border-border bg-card p-4">
        <StatBox label="BP" value={latest?.bp} unit="mmHg" />
        <StatBox label="Heart rate" value={latest?.hr} unit="bpm" />
        <StatBox label="R. rate" value={latest?.rr} unit="/min" />
        <StatBox label="SpO₂" value={latest?.spo2} unit="%" />
        <StatBox
          label="Temp"
          value={latest?.temp}
          unit="°C"
          tone={tempTone(latest?.temp)}
        />
        <StatBox label="Weight" value={latest?.weight} unit="kg" />
        <StatBox label="BMI" value={latest ? bmi(latest) : undefined} />
      </View>

      <Card
        title="Vitals"
        icon="waveform.path.ecg"
        action={
          <Button
            variant="outline"
            size="sm"
            className="h-9 min-h-0 rounded-full px-4"
            textClassName="text-sm"
            onPress={() => setOpen(true)}
            icon={
              <IconSymbol
                name="heart.text.square"
                size={15}
                color={primaryColor}
              />
            }
          >
            Record vitals
          </Button>
        }
      >
        {list.length === 0 ? (
          <Text className="text-sm text-muted-foreground">
            No vitals recorded.
          </Text>
        ) : (
          <View>
            <View className="flex-row border-b border-border bg-muted/50 px-1 py-2">
              {["Date / time", "Temp", "BP", "Pulse", "R. Rate", "SpO₂"].map(
                (h, i) => (
                  <Text
                    key={h}
                    className={`text-xs font-semibold uppercase tracking-wider text-muted-foreground ${i === 0 ? "flex-1" : "w-16"}`}
                  >
                    {h}
                  </Text>
                ),
              )}
            </View>
            {list.map((r) => (
              <View
                key={r.id}
                className="flex-row items-center border-b border-border px-1 py-2.5"
              >
                <Text className="flex-1 text-sm text-foreground">
                  {formatDate(
                    r.recordedAt ? new Date(r.recordedAt).toISOString() : null,
                  )}
                </Text>
                <Text
                  className={`w-16 text-sm ${tempTone(r.temp) === "danger" ? "font-bold text-danger" : "text-foreground"}`}
                >
                  {r.temp ?? "—"}
                </Text>
                <Text className="w-16 text-sm text-foreground">
                  {r.bp ?? "—"}
                </Text>
                <Text className="w-16 text-sm text-foreground">
                  {r.hr ?? "—"}
                </Text>
                <Text className="w-16 text-sm text-foreground">
                  {r.rr ?? "—"}
                </Text>
                <Text className="w-16 text-sm text-foreground">
                  {r.spo2 ?? "—"}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <RecordVitalsModal
        open={open}
        onClose={() => setOpen(false)}
        patientId={patient.id}
      />
    </View>
  );
}

// ── Orders / Medications / Results / Visits ──────────────────────────────────

function Orders({
  kinds,
  empty,
}: {
  kinds: ClinicalOrder["kind"][];
  empty: string;
}) {
  const patient = usePatient();
  const orders = useOrdersStore((s) => s.orders);
  const list = useMemo(
    () =>
      orders
        .filter((o) => o.patientId === patient.id && kinds.includes(o.kind))
        .sort((a, b) => b.createdAt - a.createdAt),
    [orders, patient.id, kinds],
  );

  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      {list.length === 0 ? (
        <View className="items-center px-4 py-10">
          <Text className="text-sm text-muted-foreground">{empty}</Text>
        </View>
      ) : (
        list.map((o) => (
          <View
            key={o.id}
            className="flex-row items-center justify-between gap-3 border-b border-border px-4 py-3"
          >
            <View className="flex-1 min-w-0">
              <Text className="font-semibold text-foreground" numberOfLines={1}>
                {o.name}
              </Text>
              <Text className="font-mono text-xs text-muted-foreground">
                {o.orderNumber}
              </Text>
            </View>
            <StatusPill status={o.status} size="sm" />
          </View>
        ))
      )}
    </View>
  );
}

function Results() {
  const patient = usePatient();
  const orders = useOrdersStore((s) => s.orders);
  const list = useMemo(
    () =>
      orders
        .filter((o) => o.patientId === patient.id && o.status === "completed")
        .sort((a, b) => b.createdAt - a.createdAt),
    [orders, patient.id],
  );

  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      {list.length === 0 ? (
        <View className="items-center px-4 py-10">
          <Text className="text-sm text-muted-foreground">
            No results available.
          </Text>
        </View>
      ) : (
        list.map((o) => (
          <View key={o.id} className="gap-1 border-b border-border px-4 py-3">
            <View className="flex-row items-center justify-between">
              <Text className="font-semibold text-foreground">{o.name}</Text>
              <StatusPill status="completed" label="Resulted" size="sm" />
            </View>
            <Text className="text-xs text-muted-foreground">
              {o.orderNumber} · within normal limits
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

function Visits() {
  const patient = usePatient();
  if (!patient.lastVisit) return <EmptyTab label="Visits" />;
  return (
    <View className="gap-3">
      <View className="gap-2 rounded-2xl border border-border bg-card p-4">
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-foreground">
            {patient.complaint ?? "Consultation"}
          </Text>
          <StatusPill status="completed" size="sm" />
        </View>
        <Text className="text-xs text-muted-foreground">
          {formatDate(patient.lastVisit)} · Outpatient
        </Text>
        <Text className="text-sm text-foreground">
          Initial assessment completed. Follow-up as needed.
        </Text>
      </View>
    </View>
  );
}
