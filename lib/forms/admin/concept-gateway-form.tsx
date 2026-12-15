import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { getSessionClient } from "@/lib/api/session-client";
import { SDKError } from "@/lib/api/http-client";
import { updateGatewayConfig } from "@/lib/api/reference";
import { useSessionStore } from "@/store/session-store";
import type { FormValues } from "@/components/ui/dynamic-form";

/** Where this installation pulls its concept dictionary from — the
 * Concept Gateway's address, this hospital's id there, and its API key
 * (write-only: the server never returns it). `context` carries the
 * current values. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.concept-gateway",
    version: 1,
    label: "Concept gateway",
    presentation: "sheet",
    initialValues: (ctx) => ({ base_url: ctx.baseUrl ?? "", hospital_id: ctx.hospitalId ?? "" }),
    resolveFields: async () => [
      { key: "base_url", label: "Gateway address", required: true, placeholder: "https://concepts.example.org" },
      { key: "hospital_id", label: "Hospital id", required: true },
      { key: "api_key", label: "API key", type: "password", placeholder: "Leave blank to keep the current key" },
    ],
    submit: async (v) => {
      const { activeProfileId, profiles } = useSessionStore.getState();
      const profile = profiles.find((p) => p.id === activeProfileId);
      if (!profile) return { ok: false, error: "No active profile." };
      try {
        const res = await updateGatewayConfig(
          getSessionClient(profile.backendUrl, { getAuthToken: () => useSessionStore.getState().activeToken }),
          {
            base_url: String(v.base_url ?? ""),
            hospital_id: String(v.hospital_id ?? ""),
            api_key: v.api_key ? String(v.api_key) : undefined,
          },
        );
        toast.success("Gateway saved", { description: res.restart_required ? "Restart the server to apply it." : undefined });
        return { ok: true, data: null };
      } catch (err) {
        return { ok: false, error: err instanceof SDKError ? err.message : "Something went wrong." };
      }
    },
  }),
);
