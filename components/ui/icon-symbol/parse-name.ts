/**
 * Animation verbs an icon name can be prefixed with (e.g.
 * "spin.arrow.clockwise") to opt into an animated presentation — the verb
 * is a capability declared on the name itself, gated at runtime by
 * IconSymbol's own `spinning` trigger prop. Extend this list (and the
 * corresponding case in each IconSymbol platform file) as more verbs are
 * needed — e.g. a future "pulse" for an opacity breathe effect.
 */
export type IconVerb = "spin";

const VERBS: readonly IconVerb[] = ["spin"];

/**
 * Splits a verb-prefixed icon name into its verb and the real icon name to
 * resolve/render — e.g. "spin.arrow.clockwise" -> { verb: "spin", base:
 * "arrow.clockwise" }. Names with no recognized verb prefix (the vast
 * majority — SF Symbol names themselves are dot-separated, e.g.
 * "arrow.right.circle", but none begin with a recognized verb) pass through
 * unchanged with `verb: null`.
 */
export function parseIconName<T extends string>(
  name: string,
): { verb: IconVerb | null; base: T } {
  for (const verb of VERBS) {
    const prefix = `${verb}.`;
    if (name.startsWith(prefix)) {
      return { verb, base: name.slice(prefix.length) as T };
    }
  }
  return { verb: null, base: name as T };
}
