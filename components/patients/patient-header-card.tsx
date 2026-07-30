import React, { type ReactNode } from "react";
import { View, Text } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { Patient } from "@/types/patients";
import { ageFromBirthdate, formatDate, fullName } from "@/lib/format";

/** Reusable patient identity card (design.md §6) — detail, triage, consult. */
interface PatientHeaderCardProps {
  patient: Patient;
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

export function PatientHeaderCard({ patient, actions }: PatientHeaderCardProps) {
  const person = patient.person;
  const age = ageFromBirthdate(person.birthdate);
  const sex = person.sex.charAt(0).toUpperCase() + person.sex.slice(1);

  return (
    <View className="rounded-2xl border border-border bg-card p-5 border-continuous">
      <View className="flex flex-col md:flex-row flex-wrap items-start md:items-center gap-4">
        <Avatar
          given={person.given_name}
          family={person.family_name}
          size={64}
        />

        <View className="min-w-0 flex-1 gap-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-xl font-bold text-foreground">
              {fullName(person.given_name, person.family_name)}
            </Text>
          </View>

          <View className="mt-1 flex-row flex-wrap items-center gap-x-4 gap-y-1">
            <Fact icon="calendar">
              {person.birthdate
                ? `${formatDate(person.birthdate)}${age != null ? ` (${age}y)` : ""}`
                : "DOB unknown"}
            </Fact>
            <Fact icon="person.2.fill">{sex}</Fact>
            {person.primary_phone ? (
              <Fact icon="phone.fill">{person.primary_phone}</Fact>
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
