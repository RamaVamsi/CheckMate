import { Environment } from "../types";

/**
 * Replaces every {{key}} in `input` with the matching enabled variable's
 * value from the active environment. Unmatched placeholders are left
 * untouched (rather than becoming an empty string) so a typo or missing
 * variable is obvious in the response/error instead of silently vanishing.
 */
export function resolveTemplate(input: string, env: Environment | null): string {
  if (!input.includes("{{")) return input;
  if (!env) return input;

  const lookup: Record<string, string> = {};
  for (const v of env.variables) {
    if (v.enabled && v.key.trim()) lookup[v.key.trim()] = v.value;
  }

  return input.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (match, key) => {
    return key in lookup ? lookup[key] : match;
  });
}

/** Returns the variable names referenced in `input` that have no match (or are disabled) in `env`. */
export function findUnresolvedVariables(input: string, env: Environment | null): string[] {
  const names = new Set<string>();
  const matches = input.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g);
  const lookup = new Set(
    (env?.variables ?? []).filter((v) => v.enabled && v.key.trim()).map((v) => v.key.trim())
  );
  for (const m of matches) {
    if (!lookup.has(m[1])) names.add(m[1]);
  }
  return [...names];
}
