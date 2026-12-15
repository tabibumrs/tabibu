import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { DocumentList, ImageGallery } from "@/components/ui/files";
import { usePrivilege } from "@/hooks/use-privilege";
import type { Patient } from "@/types/patients";

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <View className="gap-3 rounded-3xl bg-card p-5" style={{ borderCurve: "continuous" }}>
      <View className="gap-0.5">
        <Text className="text-lg font-semibold text-foreground">{title}</Text>
        <Text className="text-sm text-muted-foreground">{hint}</Text>
      </View>
      {children}
    </View>
  );
}

/**
 * The chart's Attachments tab — everything filed against this patient in
 * the shared files store: outside documents (referral letters, external lab
 * and imaging reports, consent forms), clinical photos, and the person's
 * identity documents (ID and insurance card scans).
 */
export function AttachmentsTab({ patient }: { patient: Patient }) {
  const canEditPatient = usePrivilege("patients:write");
  const canEditPerson = usePrivilege("persons:write");
  return (
    <ScreenLayoutScrollView>
      <View className="gap-3 pb-8 pt-2">
        <Section title="Documents" hint="Referral letters, outside results, signed consent forms.">
          <DocumentList table="patients" id={patient.id} kind="document" editable={canEditPatient} />
        </Section>
        <Section title="Clinical photos" hint="Wounds, rashes, anything worth comparing over time.">
          <ImageGallery
            table="patients"
            id={patient.id}
            kind="gallery"
            editable={canEditPatient}
            emptyText="No clinical photos yet."
          />
        </Section>
        <Section title="Identity documents" hint="ID, insurance and NHIF cards.">
          <DocumentList
            table="persons"
            id={patient.person.id}
            kind="document"
            editable={canEditPerson}
            emptyText="No identity documents yet."
          />
        </Section>
      </View>
    </ScreenLayoutScrollView>
  );
}
