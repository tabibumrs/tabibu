/** Mirrors `modules/files/models.File` — one stored upload (an avatar, a
 * gallery photo, a document, an attachment, a logo). `url` is the stable,
 * auth-gated content route, relative to the server root — resolve it with
 * `useFileSource` / `resolveFileUrl` (lib/media/source.ts). */
export interface StoredFile {
  id: string;
  resource_table: string;
  resource_id: string;
  kind: FileKind;
  file_name?: string;
  content_type: string;
  size_bytes: number;
  width?: number;
  height?: number;
  caption?: string;
  display_order: number;
  is_primary: boolean;
  uploaded_by?: string;
  created_at: string;
  url: string;
  is_image: boolean;
}

/** Kinds the built-in modules register — application-defined text on the
 * server, so this is open-ended. */
export type FileKind =
  "avatar" | "gallery" | "document" | "attachment" | "logo" | (string & {});

/** GET /files/resources — which tables take which kinds. */
export interface FileResourceInfo {
  table: string;
  kinds: Record<string, { multiple: boolean; accept: "images" | "documents" }>;
}

/** A file picked on-device, not yet uploaded. */
export interface LocalFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  /** Web pickers hand back the File itself — uploaded as-is. */
  file?: Blob;
}

export interface UpdateFileRequest {
  caption?: string;
  file_name?: string;
  display_order?: number;
  is_primary?: boolean;
}
