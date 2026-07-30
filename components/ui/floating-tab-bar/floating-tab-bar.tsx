import { useBreakpoint } from "@/hooks/use-breakpoint";
import { Sidebar } from "./sidebar";
import { MobileBar } from "./mobile-bar";

/** Takes no props — the bar reads everything it needs from stores/route state. */
export type FloatingTabBarProps = Record<string, never>;

/**
 * The app's global navigation, rendered as a floating overlay above screen
 * content (see `app/(tabs)/_layout.tsx`, where the real tab bar is hidden with
 * `tabBar={() => null}`).
 *
 * Two genuinely different layouts rather than one responsive tree — a left rail
 * on md+, a bottom pill on narrow screens — so each is split into its own
 * component and only that one's hooks run.
 */
export function FloatingTabBar() {
  const { md } = useBreakpoint();
  return md ? <Sidebar /> : <MobileBar />;
}
