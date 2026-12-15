import { useSessionStore } from "@/store/session-store";

/**
 * Whether the signed-in profile holds one exact backend privilege string
 * (e.g. "admin:system:view") — super admins always do. For the fine-grained
 * checks the module-level CASL rules (lib/ability.ts, useCan) don't model:
 * those map privileges to a module subject + verb, so two different
 * "view" privileges inside one module (admin:users:view vs
 * admin:system:view) are indistinguishable there.
 */
export function usePrivilege(privilege: string): boolean {
  return useSessionStore((s) => {
    const profile = s.profiles.find((p) => p.id === s.activeProfileId);
    if (!profile) return false;
    return profile.isSuperAdmin || profile.privileges.includes(privilege);
  });
}
