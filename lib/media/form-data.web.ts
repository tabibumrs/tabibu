import type { LocalFile } from "@/types/files";

/** Web counterpart of form-data.ts — the browser's FormData needs a real
 * Blob, so a picked/compressed object URL is fetched back into one. */
export async function appendFile(
  form: FormData,
  field: string,
  file: LocalFile,
) {
  const blob = file.file ?? (await (await fetch(file.uri)).blob());
  form.append(field, blob, file.name);
}
