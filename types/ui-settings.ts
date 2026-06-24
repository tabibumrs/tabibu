import type { ScreenModule } from "@/lib/modules";
import type { DepartmentCode } from "@/lib/departments";

export interface UISettings {
  sidebarPinned: boolean;
  /** Modules pinned to the rail by the user, in display order. */
  starred: ScreenModule[];
  /** Active department — drives the default rail preset. */
  department: DepartmentCode;
}
