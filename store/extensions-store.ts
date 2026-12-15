import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import * as extensionsApi from "@/lib/api/extensions";
import { SDKError } from "@/lib/api/http-client";
import type { Extension } from "@/types/extensions";

interface ExtensionsState {
  extensions: Extension[];
  loading: boolean;
  error: string | null;

  fetchExtensions: () => Promise<void>;
  enableExtension: (name: string) => Promise<void>;
  disableExtension: (name: string) => Promise<void>;
  reloadExtension: (name: string) => Promise<void>;
  removeExtension: (name: string) => Promise<void>;
  updateConfig: (name: string, config: Record<string, string>) => Promise<void>;
  installExtension: (source: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  updateExtension: (name: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}

function getClient() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    // Read live — HttpClient is memoized per backendUrl, so getAuthToken must not capture a snapshot.
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong.";
}

export const useExtensionsStore = create<ExtensionsState>()((set, get) => ({
  extensions: [],
  loading: false,
  error: null,

  installExtension: async (source) => {
    try {
      await extensionsApi.installExtension(getClient(), source);
      await get().fetchExtensions();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
  updateExtension: async (name) => {
    try {
      await extensionsApi.updateExtension(getClient(), name);
      await get().fetchExtensions();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchExtensions: async () => {
    set({ loading: true, error: null });
    try {
      // List endpoints return {data, options} — see types/api.ts's
      // ListResponse doc comment. No pagination UI yet, so `options` (page
      // meta, sort/filter fields) is unused for now.
      const page = await extensionsApi.listExtensions(getClient());
      set({ extensions: page.data, loading: false });
    } catch (err) {
      set({ loading: false, error: errorMessage(err) });
    }
  },

  enableExtension: async (name) => {
    await extensionsApi.setEnabled(getClient(), name, true);
    set((s) => ({
      extensions: s.extensions.map((e) =>
        e.name === name ? { ...e, is_enabled: true } : e,
      ),
    }));
  },

  disableExtension: async (name) => {
    await extensionsApi.setEnabled(getClient(), name, false);
    set((s) => ({
      extensions: s.extensions.map((e) =>
        e.name === name ? { ...e, is_enabled: false } : e,
      ),
    }));
  },

  reloadExtension: async (name) => {
    await extensionsApi.reloadExtension(getClient(), name);
    set((s) => ({
      extensions: s.extensions.map((e) =>
        e.name === name ? { ...e, status: "running" } : e,
      ),
    }));
  },

  removeExtension: async (name) => {
    await extensionsApi.removeExtension(getClient(), name);
    set((s) => ({
      extensions: s.extensions.filter((e) => e.name !== name),
    }));
  },

  updateConfig: async (name, config) => {
    await extensionsApi.updateConfig(getClient(), name, config);
    set((s) => ({
      extensions: s.extensions.map((e) =>
        e.name === name ? { ...e, config } : e,
      ),
    }));
  },
}));
