/** Animation verbs an icon name can be prefixed with (e.g.
 * "spin.arrow.clockwise") to opt into an animated presentation. Extend this
 * list (and the matching case in each IconSymbol platform file) for more
 * verbs, e.g. a future "pulse". */
export type IconVerb = "spin";

const VERBS: readonly IconVerb[] = ["spin"];

/** Splits a verb-prefixed name into verb + base, e.g.
 * "spin.arrow.clockwise" -> { verb: "spin", base: "arrow.clockwise" }.
 * Names with no recognized verb prefix pass through unchanged with
 * `verb: null` (SF Symbol names are dot-separated too, but none collide
 * with a verb). */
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
