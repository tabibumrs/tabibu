import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { SectionCard } from "@/components/dashboard/section-card";
import { Button } from "@/components/ui/button";
import { DynamicForm } from "@/components/ui/dynamic-form";
import { pickDocuments } from "@/components/ui/files";
import { toast } from "@/components/ui/toast";
import { usePrivilege } from "@/hooks/use-privilege";
import { getSessionClient } from "@/lib/api/session-client";
import { SDKError } from "@/lib/api/http-client";
import { listConceptClasses, listConcepts } from "@/lib/api/concepts";
import { getGatewayConfig, seedCollection, SEED_COLLECTIONS, type GatewayConfig } from "@/lib/api/reference";
import { forms } from "@/lib/forms/runtime";
import { useSessionStore } from "@/store/session-store";

function client() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

/**
 * Admin → Concepts — the concept dictionary every clinical screen codes
 * against. Shows its size, where it syncs from (the Concept Gateway, whose
 * address/key are edited here), and seeds a bundle file directly: each of
 * the bundle's collections is posted in the FK-safe order the server needs,
 * narrated by a progress toast.
 */
export function ConceptsTab() {
  const canView = usePrivilege("admin:concepts:view_gateway");
  const canManage = usePrivilege("admin:concepts:manage_gateway");
  const canSeed = usePrivilege("admin:concepts:seed");
  const [gateway, setGateway] = useState<GatewayConfig | null>(null);
  const [stats, setStats] = useState<{ concepts?: number; classes?: number }>({});

  const load = useCallback(async () => {
    try {
      const [concepts, classes] = await Promise.all([
        listConcepts(client(), { per_page: 1 }),
        listConceptClasses(client(), { per_page: 1 }),
      ]);
      setStats({ concepts: concepts.options.meta.total, classes: classes.options.meta.total });
    } catch {
      setStats({});
    }
    if (canView) {
      try {
        setGateway(await getGatewayConfig(client()));
      } catch {
        setGateway(null);
      }
    }
  }, [canView]);

  useEffect(() => {
    void load();
  }, [load]);

  async function seed() {
    const [file] = await pickDocuments(false, ["application/json"]);
    if (!file) return;
    let bundle: Record<string, unknown[]>;
    try {
      const text = file.file ? await file.file.text() : await (await fetch(file.uri)).text();
      bundle = JSON.parse(text);
    } catch {
      toast.error("That isn't a concept bundle", { description: "Pick the JSON file the gateway exported." });
      return;
    }
    const present = SEED_COLLECTIONS.filter((c) => Array.isArray(bundle[c]) && bundle[c].length);
    if (!present.length) {
      toast.error("The bundle has no collections to seed");
      return;
    }
    const id = `seed-${Date.now()}`;
    let upserted = 0;
    for (let i = 0; i < present.length; i++) {
      const name = present[i];
      toast.progress(`Seeding ${name}`, { id, value: Math.round((i / present.length) * 100), description: `${i + 1} of ${present.length}` });
      try {
        upserted += (await seedCollection(client(), name, bundle[name])).upserted;
      } catch (err) {
        toast.error(`Seeding stopped at ${name}`, { id, description: err instanceof SDKError ? err.message : undefined, duration: 6000 });
        return;
      }
    }
    toast.success("Dictionary seeded", { id, description: `${upserted.toLocaleString()} rows applied`, duration: 4000 });
    void load();
  }

  return (
    <ScreenLayoutScrollView>
      <View className="gap-3 pb-8 pt-2">
        <SectionCard title="Dictionary" subtitle="Concepts every clinical screen codes against">
          <View className="flex-row gap-2">
            <Stat label="Concepts" value={stats.concepts} />
            <Stat label="Classes" value={stats.classes} />
          </View>
          {canSeed ? (
            <View className="flex-row">
              <Button variant="secondary" size="sm" onPress={seed}>
                Seed from a bundle file
              </Button>
            </View>
          ) : null}
        </SectionCard>
        {canView ? (
          <SectionCard
            title="Concept gateway"
            subtitle="Where the dictionary syncs from"
            trailing={
              canManage ? (
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto min-h-0 p-0"
                  onPress={() =>
                    forms.open("admin.concept-gateway", {
                      baseUrl: gateway?.base_url,
                      hospitalId: gateway?.hospital_id,
                    })
                  }
                >
                  Edit
                </Button>
              ) : undefined
            }
          >
            <DynamicForm
              readOnly
              values={{
                base_url: gateway?.base_url || "Not set",
                hospital_id: gateway?.hospital_id || "Not set",
                api_key: gateway?.api_key_set ? "Set" : "Not set",
              }}
              fields={[
                { key: "base_url", label: "Address", copyable: true },
                { key: "hospital_id", label: "Hospital id", copyable: true },
                { key: "api_key", label: "API key" },
              ]}
            />
            {gateway?.note ? <Text className="text-xs text-muted-foreground">{gateway.note}</Text> : null}
          </SectionCard>
        ) : null}
      </View>
    </ScreenLayoutScrollView>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <View className="flex-1 gap-0.5 rounded-2xl bg-muted/60 px-3 py-2.5 border-continuous">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-2xl font-semibold tabular-nums text-foreground">
        {value != null ? value.toLocaleString() : "—"}
      </Text>
    </View>
  );
}
