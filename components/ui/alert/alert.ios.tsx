import { Alert as RNAlert } from "react-native";
import type { AlertStatic } from "./types";

/** iOS's native Alert is reliable and already matches system styling
 * exactly, so this platform just re-exports it — no custom rendering
 * needed. AlertHost is a no-op here since there's nothing for it to host. */
export const Alert: AlertStatic = RNAlert;

export function AlertHost() {
  return null;
}
