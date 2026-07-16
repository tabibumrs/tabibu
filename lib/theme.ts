import type { UISettings } from "@/types/ui-settings";

/** CSS variable overrides applied via Uniwind.updateCSSVariables for each accent theme. */
export const ACCENT_VARS: Record<
  UISettings["accentTheme"],
  { light: Record<string, string>; dark: Record<string, string> }
> = {
  violet: {
    light: {
      "--color-primary": "hsl(262 83% 58%)",
      "--color-primary-hover": "hsl(263 70% 50%)",
      "--color-ring": "hsl(262 83% 58%)",
      "--color-accent": "hsl(252 100% 98%)",
      "--color-accent-foreground": "hsl(262 83% 45%)",
    },
    dark: {
      "--color-primary": "hsl(262 83% 64%)",
      "--color-primary-hover": "hsl(262 83% 70%)",
      "--color-ring": "hsl(262 83% 64%)",
      "--color-accent": "hsl(263 40% 16%)",
      "--color-accent-foreground": "hsl(252 100% 90%)",
    },
  },
  lavender: {
    light: {
      "--color-primary": "hsl(270 50% 65%)",
      "--color-primary-hover": "hsl(270 40% 55%)",
      "--color-ring": "hsl(270 50% 65%)",
      "--color-accent": "hsl(270 60% 96%)",
      "--color-accent-foreground": "hsl(270 50% 42%)",
    },
    dark: {
      "--color-primary": "hsl(270 50% 72%)",
      "--color-primary-hover": "hsl(270 50% 78%)",
      "--color-ring": "hsl(270 50% 72%)",
      "--color-accent": "hsl(270 30% 18%)",
      "--color-accent-foreground": "hsl(270 50% 88%)",
    },
  },
  mint: {
    light: {
      "--color-primary": "hsl(142 71% 38%)",
      "--color-primary-hover": "hsl(142 71% 32%)",
      "--color-ring": "hsl(142 71% 38%)",
      "--color-accent": "hsl(142 65% 94%)",
      "--color-accent-foreground": "hsl(142 71% 26%)",
    },
    dark: {
      "--color-primary": "hsl(142 60% 48%)",
      "--color-primary-hover": "hsl(142 60% 55%)",
      "--color-ring": "hsl(142 60% 48%)",
      "--color-accent": "hsl(142 40% 14%)",
      "--color-accent-foreground": "hsl(142 60% 85%)",
    },
  },
  sky: {
    light: {
      "--color-primary": "hsl(199 89% 48%)",
      "--color-primary-hover": "hsl(199 89% 40%)",
      "--color-ring": "hsl(199 89% 48%)",
      "--color-accent": "hsl(199 89% 94%)",
      "--color-accent-foreground": "hsl(199 89% 30%)",
    },
    dark: {
      "--color-primary": "hsl(199 89% 60%)",
      "--color-primary-hover": "hsl(199 89% 68%)",
      "--color-ring": "hsl(199 89% 60%)",
      "--color-accent": "hsl(199 60% 14%)",
      "--color-accent-foreground": "hsl(199 89% 85%)",
    },
  },
};
