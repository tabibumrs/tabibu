import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useExtensionsStore } from "@/store/extensions-store";
import type { FormValues } from "@/components/ui/dynamic-form";

/** Install an extension from the registry (by name) or a .tabibu package
 * path on the server. */
registerForm(
  singleStepForm<FormValues>({
    id: "extensions.install",
    version: 1,
    label: "Install extension",
    presentation: "sheet",
    initialValues: (ctx) => ({ source: ctx.source ?? "" }),
    resolveFields: async () => [
      {
        key: "source",
        label: "Extension",
        required: true,
        placeholder: "Registry name, or /path/to/package.tabibu",
      },
    ],
    submit: async (v) => {
      const source = String(v.source ?? "").trim();
      if (!source) return { ok: false, error: "Enter an extension name or package path." };
      const id = toast.loading(`Installing ${source}…`);
      const res = await useExtensionsStore.getState().installExtension(source);
      if (!res.ok) {
        toast.error("Install failed", { id, description: res.error, duration: 8000 });
        return res;
      }
      toast.success(`${source} installed`, { id, duration: 3000 });
      return { ok: true, data: null };
    },
  }),
);
