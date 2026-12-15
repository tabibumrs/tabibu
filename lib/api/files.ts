import type { HttpClient } from "./http-client";
import type {
  FileResourceInfo,
  StoredFile,
  UpdateFileRequest,
} from "@/types/files";
export type { HttpClient } from "./http-client";

/** GET /files?resource_table=&resource_id=&kind= — primary first. */
export async function listFiles(
  client: HttpClient,
  table: string,
  resourceId: string,
  kind?: string,
): Promise<StoredFile[]> {
  const res = await client.get<{ data: StoredFile[] }>("/v1/files/", {
    params: { resource_table: table, resource_id: resourceId, kind },
  });
  return res.data ?? [];
}

/** POST /files (multipart). `form` must carry `file`, `resource_table`,
 * `resource_id` and optionally `kind`/`caption`/`is_primary` — built by
 * files-store's `upload`. */
export async function uploadFile(
  client: HttpClient,
  form: FormData,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<StoredFile> {
  const res = await client.upload<{ data: StoredFile }>("/v1/files/", form, {
    onProgress,
    signal,
  });
  return res.data;
}

/** PUT /files/:id — caption, file name, order, primary. */
export async function updateFile(
  client: HttpClient,
  id: string,
  body: UpdateFileRequest,
): Promise<StoredFile> {
  const res = await client.put<{ data: StoredFile }>(`/v1/files/${id}`, body);
  return res.data;
}

/** DELETE /files/:id. */
export async function deleteFile(
  client: HttpClient,
  id: string,
): Promise<void> {
  await client.delete(`/v1/files/${id}`);
}

/** GET /files/resources. */
export async function listFileResources(
  client: HttpClient,
): Promise<FileResourceInfo[]> {
  const res = await client.get<{ data: FileResourceInfo[] }>(
    "/v1/files/resources",
  );
  return res.data ?? [];
}
