import { router } from "expo-router";

/**
 * Typed pushes for the cross-module detail screens. They live on the root
 * stack (app/<module>/[id].tsx, above the tabs), so each push lands on top
 * of whatever the user is looking at — a list in another tab, a detail
 * screen, a screen under an open sheet — and Back returns exactly there.
 * Use these instead of hand-built `router.push({ pathname })` objects.
 */
export const nav = {
  /** `name` lets the screen title itself before the record loads. */
  patient(id: string | number, name?: string) {
    router.push({
      pathname: "/patients/[id]",
      params: name ? { id: String(id), name } : { id: String(id) },
    });
  },
  person(id: string | number) {
    router.push({ pathname: "/persons/[id]", params: { id: String(id) } });
  },
  bill(id: string | number) {
    router.push({ pathname: "/billing/[id]", params: { id: String(id) } });
  },
  order(id: string | number) {
    router.push({ pathname: "/orders/[id]", params: { id: String(id) } });
  },
  role(id: string | number) {
    router.push({ pathname: "/admin/roles/[id]" as never, params: { id: String(id) } });
  },
  inventoryItem(id: string | number) {
    router.push({ pathname: "/inventory/[id]", params: { id: String(id) } });
  },
};
