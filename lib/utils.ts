import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Deep-clones plain JSON-ish data (objects, arrays, `Date`, primitives) —
 * used anywhere a component needs to guarantee it never mutates a caller-
 * owned object (e.g. DynamicForm's `model` prop). Deliberately not
 * `structuredClone`: Hermes support for it isn't guaranteed across the RN
 * versions this app targets, so this stays dependency-free. Functions and
 * other non-plain values pass through unchanged rather than throwing —
 * shouldn't appear in form data anyway, but a UI utility failing loudly on
 * unexpected input is worse than a silent no-op here.
 */
export function deepClone<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (Array.isArray(value)) return value.map((v) => deepClone(v)) as T;
  const out = {} as T;
  for (const key of Object.keys(value as object) as (keyof T)[]) {
    out[key] = deepClone((value as T)[key]);
  }
  return out;
}
