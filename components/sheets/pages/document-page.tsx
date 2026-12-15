import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { DetailHero } from "@/components/ui/detail-hero";
import { DocumentList } from "@/components/ui/files";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { usePrivilege } from "@/hooks/use-privilege";
import { useThemeColor } from "@/hooks/use-theme-color";
import { registerSheet, type SheetPageProps } from "@/lib/sheets/registry";
import { useClinicalStore } from "@/store/clinical-store";
import type { ClinicalDocumentEntry } from "@/types/clinical";
import { useSheet, useSheetChrome } from "../sheet-context";

/** A clinical document — its text, status and attachments. "Finalise"
 * signs off a preliminary one; void sits in the menu. */
function DocumentSheetPage({ params }: SheetPageProps<{ documentId?: string }>) {
  const id = Number(params.documentId);
  const [doc, setDoc] = useState<ClinicalDocumentEntry | null>(null);
  const canWrite = usePrivilege("clinical:write");
  const primary = useThemeColor("primary");
  const sheet = useSheet();

  const load = useCallback(async () => {
    const res = await useClinicalStore.getState().getDocument(id);
    if (res.ok) setDoc(res.data);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  async function update(status: "final" | "amended") {
    const res = await useClinicalStore.getState().updateDocument(id, { status });
    if (!res.ok) return toast.error("Couldn't update the document", { description: res.error });
    setDoc(res.data);
    toast.success(status === "final" ? "Document finalised" : "Marked amended");
  }

  useSheetChrome({
    actions:
      canWrite && doc?.status === "preliminary"
        ? [{ key: "final", label: "Finalise", icon: "checkmark.circle", primary: true, onPress: () => update("final") }]
        : undefined,
    menu: canWrite && doc
      ? [
          ...(doc.status === "final"
            ? [{ key: "amend", label: "Mark amended", icon: "pencil" as const, onSelect: () => update("amended") }]
            : []),
          {
            key: "void",
            label: "Void document",
            icon: "trash",
            destructive: true,
            onSelect: async () => {
              const res = await useClinicalStore.getState().voidDocument(id);
              if (!res.ok) return toast.error("Couldn't void it", { description: res.error });
              toast.success("Document voided");
              sheet.close();
            },
          },
        ]
      : undefined,
  });

  if (!doc) {
    return (
      <View className="items-center gap-3 px-4 pb-6 pt-4">
        <Skeleton className="h-16 w-16 rounded-full" />
        <Skeleton className="h-4 w-40 rounded-full" />
        <Skeleton className="mt-4 h-40 w-full rounded-3xl" />
      </View>
    );
  }

  return (
    <View className="gap-4 px-4 pb-6">
      <DetailHero
        media={
          <View className="h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <IconSymbol name="doc.text" size={26} color={primary} />
          </View>
        }
        title={doc.title || doc.concept_type_name || "Document"}
        caption={new Date(doc.created_at).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })}
        status={doc.status}
      >
        {doc.title && doc.concept_type_name ? (
          <Text className="text-sm text-muted-foreground">{doc.concept_type_name}</Text>
        ) : null}
      </DetailHero>
      <View className="gap-2 rounded-3xl bg-muted/80 p-4" style={{ borderCurve: "continuous" }}>
        <Text className="text-base leading-6 text-foreground">{doc.body}</Text>
      </View>
      {doc.recommendation ? (
        <View className="gap-1 rounded-3xl bg-muted/80 p-4" style={{ borderCurve: "continuous" }}>
          <Text className="text-sm font-medium text-muted-foreground">Recommendation</Text>
          <Text className="text-base leading-6 text-foreground">{doc.recommendation}</Text>
        </View>
      ) : null}
      <View className="gap-2">
        <Text className="text-lg font-semibold text-foreground">Attachments</Text>
        <DocumentList
          table="clinical_documents"
          id={String(doc.id)}
          kind="attachment"
          editable={canWrite}
          emptyText="No attachments."
        />
      </View>
    </View>
  );
}

registerSheet({ id: "clinical.document", Page: DocumentSheetPage });
