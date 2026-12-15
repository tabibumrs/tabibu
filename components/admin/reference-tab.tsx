import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { Button } from "@/components/ui/button";
import { DataRow, type DataRowConfig } from "@/components/ui/data";
import { FilterStrip } from "@/components/ui/filter-strip";
import { toast } from "@/components/ui/toast";
import { usePrivilege } from "@/hooks/use-privilege";
import { getSessionClient } from "@/lib/api/session-client";
import { SDKError } from "@/lib/api/http-client";
import {
  listEncounterRoles,
  retireReference,
  type EncounterRole,
  type ReferenceKind,
} from "@/lib/api/reference";
import { formatLabel } from "@/lib/forms";
import { forms } from "@/lib/forms/runtime";
import { useReferenceStore } from "@/store/reference-store";
import { useSessionStore } from "@/store/session-store";

function client() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

const KINDS: { value: ReferenceKind; label: string; hint: string; privilege: string }[] = [
  { value: "encounter-types", label: "Encounter types", hint: "Kinds of clinical contact — triage, consultation, discharge.", privilege: "visits:write" },
  { value: "encounter-roles", label: "Encounter roles", hint: "The part a clinician plays in an encounter.", privilege: "visits:write" },
  { value: "attribute-types", label: "Person attributes", hint: "Extra fields recorded on every person — occupation, religion, tribe.", privilege: "persons:write" },
  { value: "relationship-types", label: "Relationships", hint: "How two people relate — parent/child, spouse, guardian.", privilege: "persons:write" },
];

interface Row {
  id: string;
  name: string;
  detail?: string;
  values: Record<string, unknown>;
}

const config: DataRowConfig<Omit<Row, "values">> = {
  id: { hidden: true },
  name: { pinned: true, bold: true },
  detail: { pinned: true },
};

/** Admin → Reference data — the dictionaries other screens pick from. One
 * list per kind; add/edit through the shared admin.reference form.
 * (Encounter roles can only be added — the backend has no edit/retire
 * route for them.) */
export function ReferenceTab() {
  const [kind, setKind] = useState<ReferenceKind>("encounter-types");
  const encounterTypes = useReferenceStore((s) => s.encounterTypes);
  const attributeTypes = useReferenceStore((s) => s.attributeTypes);
  const relationshipTypes = useReferenceStore((s) => s.relationshipTypes);
  const [roles, setRoles] = useState<EncounterRole[]>([]);
  const meta = KINDS.find((k) => k.value === kind)!;
  const canEdit = usePrivilege(meta.privilege);

  const loadRoles = useCallback(async () => {
    try {
      setRoles((await listEncounterRoles(client())).data ?? []);
    } catch {
      setRoles([]);
    }
  }, []);
  useEffect(() => {
    if (kind === "encounter-roles") void loadRoles();
  }, [kind, loadRoles]);

  const rows: Row[] =
    kind === "encounter-types"
      ? encounterTypes.filter((t) => !t.retired).map((t) => ({ id: String(t.id), name: t.name, detail: t.description, values: { name: t.name, description: t.description ?? "" } }))
      : kind === "encounter-roles"
        ? roles.filter((r) => !r.retired).map((r) => ({ id: String(r.id), name: r.name, values: { name: r.name } }))
        : kind === "attribute-types"
          ? attributeTypes
              .filter((t) => !t.retired)
              .map((t) => ({ id: String(t.id), name: t.name, detail: `${formatLabel(t.datatype)}${t.description ? ` · ${t.description}` : ""}`, values: { name: t.name, datatype: t.datatype, sort_weight: String(t.sort_weight), description: t.description ?? "" } }))
          : relationshipTypes
              .filter((t) => !t.retired)
              .map((t) => ({ id: String(t.id), name: `${t.a_is_to_b} ↔ ${t.b_is_to_a}`, detail: t.description, values: { a_is_to_b: t.a_is_to_b, b_is_to_a: t.b_is_to_a, description: t.description ?? "" } }));

  async function retire(row: Row) {
    try {
      await retireReference(client(), kind, Number(row.id));
      toast.success(`${row.name} retired`);
      if (kind === "encounter-roles") void loadRoles();
      else void useReferenceStore.getState().fetchAll();
    } catch (err) {
      toast.error("Couldn't retire it", { description: err instanceof SDKError ? err.message : undefined });
    }
  }

  const edit = (row?: Row) =>
    forms.open("admin.reference", {
      kind,
      id: row?.id,
      values: row ? JSON.stringify(row.values) : undefined,
    });

  return (
    <ScreenLayoutScrollView>
      <View className="gap-3 pb-8 pt-2">
        <FilterStrip options={KINDS} value={kind} onChange={(v) => setKind(v as ReferenceKind)} accessibilityLabel="Reference data" />
        <View className="flex-row items-center justify-between gap-3">
          <Text className="flex-1 text-sm text-muted-foreground">{meta.hint}</Text>
          {canEdit ? (
            <Button size="sm" variant="secondary" onPress={() => edit()}>
              Add
            </Button>
          ) : null}
        </View>
        <View className="gap-1">
          {rows.length === 0 ? (
            <Text className="py-6 text-center text-sm text-muted-foreground">Nothing here yet.</Text>
          ) : (
            rows.map((row) => (
              <DataRow
                key={row.id}
                id={row.id}
                data={{ id: row.id, name: row.name, detail: row.detail }}
                config={config}
                onPress={canEdit && kind !== "encounter-roles" ? () => edit(row) : undefined}
                actions={
                  canEdit && kind !== "encounter-roles"
                    ? [
                        { label: "Edit", icon: "pencil", primary: true, onPress: () => edit(row) },
                        { label: "Retire", icon: "trash", onPress: () => void retire(row) },
                      ]
                    : undefined
                }
              />
            ))
          )}
        </View>
      </View>
    </ScreenLayoutScrollView>
  );
}
