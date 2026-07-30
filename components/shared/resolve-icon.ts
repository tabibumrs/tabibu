import { MODULES } from "@/lib/modules";
import type { ScreenActionConfig, ScreenModule } from "@/types/screen-layout";

/**
 * Resolves the SF Symbol name for a module action — falls back to the
 * module's own quickAction icon for the first (index 0) action, then to a
 * generic circle. Not screen-specific: anything resolving an icon for a
 * module-scoped action can reuse this.
 */
export function resolveIcon(
  action: ScreenActionConfig,
  module: ScreenModule,
  index: number,
): string {
  return (
    action.icon ??
    (index === 0 ? MODULES[module]?.quickAction?.sfSymbol : undefined) ??
    "circle"
  );
}
