import { View, Text } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import type { Patient } from "@/types/patients";
import { formatDate, ageFromBirthdate } from "@/lib/format";

/** Compact persistent strip in the hero showing key patient identity facts —
 * always visible regardless of which tab is active, distinct from the
 * Summary tab's own (editable) Identity card. */
export function PatientBioStrip({ patient }: { patient: Patient }) {
  const person = patient.person;
  const age = ageFromBirthdate(person.birthdate);
  const sexLabel =
    person.sex === "male"
      ? "Male"
      : person.sex === "female"
        ? "Female"
        : "Other";

  const facts = [
    person.birthdate
      ? `DOB ${formatDate(person.birthdate)}${age !== null ? ` (${age} yrs)` : ""}`
      : null,
    sexLabel,
    person.primary_phone ?? null,
  ].filter(Boolean) as string[];

  return (
    <View className="flex-row items-center gap-3 pb-2 pt-1">
      <Avatar
        given={person.given_name}
        family={person.family_name}
        dimensions={36}
        size="md"
      />
      <View className="flex-1 min-w-0">
        <View className="flex flex-col md:flex-row flex-wrap gap-x-2 gap-y-0.5">
          {facts.map((f, i) => (
            <View key={f} className="flex-row items-center gap-2">
              {i > 0 ? (
                <View className="h-3 w-px bg-border hidden md:block" />
              ) : null}
              <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                {f}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
