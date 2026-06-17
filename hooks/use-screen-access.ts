import { MODULE_SUBJECT } from "@/lib/ability";
import type { ScreenModule } from "@/components/screens/screen-layout/types";
import { useCan } from "./use-can";

export function useScreenAccess(module: ScreenModule): boolean {
  return useCan("view", MODULE_SUBJECT[module]);
}
