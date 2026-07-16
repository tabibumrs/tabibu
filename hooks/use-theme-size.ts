import { useCSSVariable } from "uniwind";

export function useDesignToken(variable: string): number {
  const value = useCSSVariable(variable);

  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string") {
    return parseCSSLength(value);
  }

  return 0;
}

function parseCSSLength(value: string): number {
  if (value.endsWith("px")) {
    return parseFloat(value);
  }

  if (value.endsWith("rem")) {
    // 1rem = root font size (usually 16px)
    return parseFloat(value) * 16;
  }

  return parseFloat(value);
}
