import React from "react";
import { View, Text, Pressable } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/status-pill";
import type { ClinicPatient } from "@/store/patients-store";
import {
  ageFromBirthdate,
  formatDate,
  listName,
  relativeDate,
} from "@/lib/format";

interface PatientRowProps {
  patient: ClinicPatient;
  wide: boolean;
  onPress?: () => void;
}

/** A single row in the patient registry (design.md §6 PatientHeaderCard family). */
export function PatientRow({ patient, wide, onPress }: PatientRowProps) {
  const age = ageFromBirthdate(patient.birthdate);
  const sex = patient.sex.charAt(0).toUpperCase() + patient.sex.slice(1);
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-accent"
    >
      {wide ? (
        <Text className="w-24 font-mono text-xs text-muted-foreground">
          {patient.mrn}
        </Text>
      ) : null}

      <Avatar given={patient.givenName} family={patient.familyName} size={36} />

      <View className="flex-1 min-w-0">
        <Text className="font-semibold text-foreground" numberOfLines={1}>
          {listName(patient.givenName, patient.familyName)}
        </Text>
        {!wide ? (
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {age != null ? `${age}y · ${sex}` : sex} · {patient.mrn}
          </Text>
        ) : null}
      </View>

      {wide ? (
        <Text className="w-28 text-sm text-muted-foreground">
          {age != null ? `${age}y · ${sex}` : sex}
        </Text>
      ) : null}

      {wide ? (
        <Text className="w-32 text-sm text-muted-foreground" numberOfLines={1}>
          {patient.phone ?? "—"}
        </Text>
      ) : null}

      {wide ? (
        <View className="w-32">
          {patient.lastVisit ? (
            <>
              <Text className="text-sm text-foreground">
                {formatDate(patient.lastVisit)}
              </Text>
              <Text className="text-xs text-muted-foreground">
                {relativeDate(patient.lastVisit)}
              </Text>
            </>
          ) : (
            <Text className="text-sm italic text-muted-foreground">Never</Text>
          )}
        </View>
      ) : null}

      <View className="w-24 items-start">
        <StatusPill status={patient.status} />
      </View>
    </Pressable>
  );
}
