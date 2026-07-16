/**
 * Notifications store — persistent notification channel preferences.
 * Will be synced to the backend once the notifications API is built.
 */
import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";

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

const STORAGE_KEY = "tabibu-notification-prefs";

export interface NotificationPrefs {
  push: boolean;
  email: boolean;
  sms: boolean;
  inApp: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  push: false,
  email: false,
  sms: false,
  inApp: false,
};

interface NotificationsState {
  prefs: NotificationPrefs;
  hasHydrated: boolean;
  setNotificationPref: (key: keyof NotificationPrefs, value: boolean) => void;
}

function save(prefs: NotificationPrefs) {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)).catch(() => {});
}

export const useNotificationsStore = create<NotificationsState>()((set, get) => {
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      const prefs = raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) } : DEFAULT_PREFS;
      set({ prefs, hasHydrated: true });
    })
    .catch(() => set({ hasHydrated: true }));

  return {
    prefs: DEFAULT_PREFS,
    hasHydrated: false,
    setNotificationPref: (key, value) => {
      const next = { ...get().prefs, [key]: value };
      set({ prefs: next });
      save(next);
    },
  };
});
