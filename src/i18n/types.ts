/**
 * ============================================================================
 *  i18n TYPES — src/i18n/types.ts
 * ============================================================================
 *
 *  English (en.ts) is the SHAPE. Every other language must satisfy
 *  `Dictionary`, which is en's shape with every literal widened to `string`
 *  — so a missing key, a misspelt key, or a list with the wrong structure is
 *  a TypeScript error, not a blank line in production.
 * ============================================================================
 */

import type { en } from "@/i18n/en";

export type Lang = "en" | "my";

export const LANGS: readonly Lang[] = ["en", "my"];

type Widen<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? readonly Widen<U>[]
    : { readonly [K in keyof T]: Widen<T[K]> };

export type Dictionary = Widen<typeof en>;

/** "Page {n} of {total}" + { n: 3, total: 27 } → "Page 3 of 27". */
export function fmt(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}

const MYANMAR_DIGITS = "၀၁၂၃၄၅၆၇၈၉";

/** Numerals in the reader's script: 14 → "14" or "၁၄". */
export function localDigits(value: number | string, lang: Lang) {
  const s = String(value);
  return lang === "my" ? s.replace(/[0-9]/g, (d) => MYANMAR_DIGITS[Number(d)]!) : s;
}
