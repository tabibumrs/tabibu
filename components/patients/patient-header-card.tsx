import React, { type ReactNode } from "react";
import { View, Text } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/status-pill";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { ClinicPatient } from "@/store/patients-store";
import { ageFromBirthdate, formatDate, fullName } from "@/lib/format";

/** Reusable patient identity card (design.md §6) — detail, triage, consult. */
interface PatientHeaderCardProps {
  patient: ClinicPatient;
  /** Right-aligned actions (e.g. Edit / Schedule buttons). */
  actions?: ReactNode;
}

function Fact({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <IconSymbol name={icon as any} size={14} color="#9ca3af" />
      <Text className="text-sm text-muted-foreground">{children}</Text>
    </View>
  );
}

export function PatientHeaderCard({
  patient,
  actions,
}: PatientHeaderCardProps) {
  const age = ageFromBirthdate(patient.birthdate);
  const sex = patient.sex.charAt(0).toUpperCase() + patient.sex.slice(1);

  return (
    <View className="rounded-2xl border border-border bg-card p-5">
      <View className="flex flex-col md:flex-row flex-wrap items-start md:items-center gap-4">
        <Avatar
          given={patient.givenName}
          family={patient.familyName}
          size={64}
        />

        <View className="min-w-0 flex-1 gap-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-xl font-bold text-foreground">
              {fullName(patient.givenName, patient.familyName)}
            </Text>
            <StatusPill status={patient.status} size="sm" />
          </View>
          <Text className="font-mono text-xs text-muted-foreground">
            {patient.mrn}
          </Text>

          <View className="mt-1 flex-row flex-wrap items-center gap-x-4 gap-y-1">
            <Fact icon="calendar">
              {patient.birthdate
                ? `${formatDate(patient.birthdate)}${age != null ? ` (${age}y)` : ""}`
                : "DOB unknown"}
            </Fact>
            <Fact icon="person.2.fill">{sex}</Fact>
            {patient.phone ? (
              <Fact icon="phone.fill">{patient.phone}</Fact>
            ) : null}
          </View>
        </View>

        {actions ? (
          <View className="flex-row items-center gap-2">{actions}</View>
        ) : null}
      </View>
    </View>
  );
}
