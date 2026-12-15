import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { stripBlank } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import type { FormValues } from "@/components/ui/dynamic-form";

const CURRENCIES = ["KES", "UGX", "TZS", "RWF", "ETB", "NGN", "GHS", "ZAR", "USD", "EUR", "GBP"];

/** The facility's identity — name, registry code, location, currency. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.installation",
    version: 1,
    label: "Facility details",
    initialValues: () => {
      const i = useReferenceStore.getState().installation;
      return {
        facility_name: i?.facility_name ?? "",
        kmhfl_code: i?.kmhfl_code ?? "",
        county: i?.county ?? "",
        sub_county: i?.sub_county ?? "",
        country: i?.country ?? "",
        currency_code: i?.currency_code ?? "KES",
      };
    },
    resolveFields: async () => [
      { key: "facility_name", label: "Facility name", required: true },
      { key: "kmhfl_code", label: "Facility code (KMHFL)", half: true },
      { key: "country", label: "Country", half: true },
      { key: "county", label: "County", half: true },
      { key: "sub_county", label: "Sub-county", half: true },
      {
        key: "currency_code",
        label: "Currency",
        type: "select",
        half: true,
        options: CURRENCIES.map((c) => ({ value: c, label: c })),
      },
    ],
    submit: async (v) => {
      const res = await useAdminStore.getState().updateInstallation(stripBlank(v as Record<string, unknown>));
      if (!res.ok) return res;
      toast.success("Facility details saved");
      return { ok: true, data: null };
    },
  }),
);
