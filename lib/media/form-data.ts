import type { LocalFile } from "@/types/files";

/** Appends a picked file to a multipart body — React Native's FormData
 * takes a `{ uri, name, type }` descriptor and streams the file itself. */
export async function appendFile(
  form: FormData,
  field: string,
  file: LocalFile,
) {
  form.append(field, {
    uri: file.uri,
    name: file.name,
    type: file.mimeType,
  } as unknown as Blob);
}
