/**
 * Files store — the shared upload store (backend `modules/files`): avatars,
 * photo galleries, patient documents, attachments, the installation logo.
 * One cache for every module, keyed by resource + kind, so the inventory
 * item screen and its sheet show the same gallery without refetching.
 *
 * `upload` is the one pipeline every picker goes through: compress
 * (react-native-compressor natively, a canvas on web — lib/media/compress)
 * → multipart POST with byte progress → cache. A single progress toast
 * narrates it ("Compressing 2 of 3", "Uploading 2 of 3") so the user sees
 * what is happening, and turns into a success/error toast at the end.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";
import * as filesApi from "@/lib/api/files";
import { compressForUpload } from "@/lib/media/compress";
import { appendFile } from "@/lib/media/form-data";
import { toast } from "@/components/ui/toast";
import type { Result } from "@/store/patients-store";
import type {
  FileKind,
  LocalFile,
  StoredFile,
  UpdateFileRequest,
} from "@/types/files";

function getClient() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong.";
}

/** Cache key for one resource's files of one kind ("" = every kind). */
export function filesKey(
  table: string,
  id: string,
  kind: FileKind = "",
): string {
  return `${table}:${id}:${kind}`;
}

/** Stable empty list for a cache miss — keeps selectors referentially
 * stable so a gallery doesn't re-render on every store change. */
export const EMPTY_FILES: StoredFile[] = [];

export interface UploadOptions {
  kind?: FileKind;
  caption?: string;
  /** Mark the (first) uploaded file primary — e.g. "Set as cover". */
  primary?: boolean;
  /** Overrides the toast's noun ("photo", "document", "logo"...). */
  noun?: string;
  /** Skip the toast — for callers that render their own progress. */
  silent?: boolean;
}

interface FilesState {
  byKey: Record<string, StoredFile[]>;

  fetchFiles: (
    table: string,
    id: string,
    kind?: FileKind,
  ) => Promise<Result<StoredFile[]>>;
  /** Compress → upload each file in turn, narrated by one progress toast.
   * Resolves with whatever uploaded; a failed file doesn't stop the rest. */
  upload: (
    table: string,
    id: string,
    files: LocalFile[],
    options?: UploadOptions,
  ) => Promise<Result<StoredFile[]>>;
  updateFile: (
    file: StoredFile,
    body: UpdateFileRequest,
  ) => Promise<Result<StoredFile>>;
  setPrimary: (file: StoredFile) => Promise<Result<StoredFile>>;
  removeFile: (file: StoredFile) => Promise<Result<null>>;
}

function plural(n: number, noun: string) {
  return n === 1 ? noun : `${noun}s`;
}

function nounFor(kind: FileKind | undefined): string {
  switch (kind) {
    case "avatar":
      return "photo";
    case "logo":
      return "logo";
    case "document":
    case "attachment":
      return "file";
    default:
      return "photo";
  }
}

export const useFilesStore = create<FilesState>((set, get) => {
  /** Re-reads both the kind-specific and the all-kinds entry for a
   * resource, whichever are cached, after a write. */
  async function refresh(table: string, id: string, kind?: FileKind) {
    const keys = [filesKey(table, id, kind ?? ""), filesKey(table, id)];
    const cached = new Set(keys.filter((k) => k in get().byKey));
    cached.add(filesKey(table, id, kind ?? ""));
    await Promise.all(
      [...cached].map((key) => {
        const k = key.split(":")[2] || undefined;
        return get().fetchFiles(table, id, k);
      }),
    );
  }

  return {
    byKey: {},

    fetchFiles: async (table, id, kind) => {
      try {
        const files = await filesApi.listFiles(
          getClient(),
          table,
          id,
          kind || undefined,
        );
        set((s) => ({
          byKey: { ...s.byKey, [filesKey(table, id, kind)]: files },
        }));
        return { ok: true, data: files };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    upload: async (table, id, files, options = {}) => {
      if (files.length === 0) return { ok: true, data: [] };
      const noun = options.noun ?? nounFor(options.kind);
      const total = files.length;
      const many = total > 1;
      const toastId = `upload:${table}:${id}:${Date.now()}`;
      const controller = new AbortController();
      let cancelled = false;

      // Each file is two phases — compressing is quick, uploading carries
      // the bytes — weighted 20/80 into one 0–100 bar across the batch.
      const report = (
        index: number,
        phase: "compress" | "upload",
        fraction: number,
      ) => {
        if (options.silent) return;
        const step =
          phase === "compress" ? fraction * 0.2 : 0.2 + fraction * 0.8;
        const value = Math.round(((index + step) / total) * 100);
        const position = many ? ` ${index + 1} of ${total}` : "";
        toast.progress(
          phase === "compress"
            ? `Preparing ${noun}${position}`
            : `Uploading ${noun}${position}`,
          {
            id: toastId,
            value,
            description: files[index].name,
            onPromiseCancelled: () => {
              cancelled = true;
              controller.abort();
            },
          },
        );
      };

      const uploaded: StoredFile[] = [];
      let failure: string | null = null;
      for (let i = 0; i < total && !cancelled; i++) {
        try {
          report(i, "compress", 0);
          const prepared = await compressForUpload(files[i]);
          report(i, "upload", 0);
          const form = new FormData();
          form.append("resource_table", table);
          form.append("resource_id", id);
          if (options.kind) form.append("kind", options.kind);
          if (options.caption) form.append("caption", options.caption);
          if (options.primary && i === 0) form.append("is_primary", "true");
          await appendFile(form, "file", prepared);
          const stored = await filesApi.uploadFile(
            getClient(),
            form,
            (fraction) => report(i, "upload", fraction),
            controller.signal,
          );
          uploaded.push(stored);
        } catch (err) {
          if (cancelled) break;
          failure = errorMessage(err);
        }
      }

      await refresh(table, id, options.kind);

      if (!options.silent) {
        const done = uploaded.length;
        if (cancelled) {
          toast.info(
            done
              ? `Upload stopped — ${done} of ${total} saved`
              : "Upload cancelled",
            {
              id: toastId,
              duration: 4000,
            },
          );
        } else if (failure && done === 0) {
          toast.error(`Couldn't upload ${plural(total, noun)}`, {
            id: toastId,
            description: failure,
            duration: 6000,
          });
        } else if (failure) {
          toast.warning(`${done} of ${total} ${plural(total, noun)} uploaded`, {
            id: toastId,
            description: failure,
            duration: 6000,
          });
        } else {
          toast.success(
            many
              ? `${done} ${plural(done, noun)} uploaded`
              : `${noun[0].toUpperCase()}${noun.slice(1)} uploaded`,
            { id: toastId, duration: 3000 },
          );
        }
      }

      if (uploaded.length === 0 && failure)
        return { ok: false, error: failure };
      return { ok: true, data: uploaded };
    },

    updateFile: async (file, body) => {
      try {
        const updated = await filesApi.updateFile(getClient(), file.id, body);
        await refresh(file.resource_table, file.resource_id, file.kind);
        return { ok: true, data: updated };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    setPrimary: (file) => get().updateFile(file, { is_primary: true }),

    removeFile: async (file) => {
      try {
        await filesApi.deleteFile(getClient(), file.id);
        await refresh(file.resource_table, file.resource_id, file.kind);
        return { ok: true, data: null };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },
  };
});
