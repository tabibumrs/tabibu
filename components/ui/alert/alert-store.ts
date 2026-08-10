import { create } from "zustand";
import type { AlertButton, AlertOptions } from "./types";

export interface AlertRequest {
  title: string;
  message?: string;
  buttons: AlertButton[];
  options?: AlertOptions;
}

interface AlertState {
  /** At most one alert is ever shown at a time — a second `alert()` call
   * while one is already open replaces it, same as RN's own Alert (native
   * alerts are singletons per-platform too). */
  request: AlertRequest | null;
  show: (request: AlertRequest) => void;
  dismiss: () => void;
}

export const useAlertStore = create<AlertState>((set) => ({
  request: null,
  show: (request) => set({ request }),
  dismiss: () => set({ request: null }),
}));
