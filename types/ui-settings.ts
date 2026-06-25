import type { ScreenModule } from "@/lib/modules";
import type { DepartmentCode } from "@/lib/departments";

/** Persisted position of the draggable chart-action rail. */
export interface RailPosition {
  /** Which screen edge the rail is docked to. */
  side: "left" | "right";
  /** Top-left corner Y as a fraction of screen height (0–1), so it adapts to any screen size. */
  topFraction: number;
}

export interface UISettings {
  sidebarPinned: boolean;
  /** Modules pinned to the rail by the user, in display order. */
  starred: ScreenModule[];
  /** Active department — drives the default rail preset. */
  department: DepartmentCode;
  /** Where the user parked the floating chart-action rail. */
  railPosition?: RailPosition;
}
