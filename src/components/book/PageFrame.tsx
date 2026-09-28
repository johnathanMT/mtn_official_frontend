/**
 * ============================================================================
 *  PAGE FRAME — the chrome every page of the spellbook shares
 * ============================================================================
 *
 *  Dark parchment, a double gold rule with a rune in each corner, a running
 *  head at the top and the folio (page number, in Roman numerals) at the
 *  foot. The gutter shadow sits on the spine side, which is why the frame
 *  needs to know whether it is a left page, a right page, or a lone page.
 *
 *  THE PAGE IS A SIZE CONTAINER. Everything inside sizes itself in container
 *  units (cqmin / cqh / cqw), not viewport units, so a page lays out
 *  identically whether it is half of a laptop spread or the whole of a phone
 *  screen — only scaled. That is what guarantees content stays inside the
 *  page bounds: it is laid out against the page, never against the window.
 * ============================================================================
 */

import type { ReactNode } from "react";

export type PageSide = "left" | "right" | "single";

const ROMAN: [number, string][] = [
  [1000, "m"],
  [900, "cm"],
  [500, "d"],
  [400, "cd"],
  [100, "c"],
  [90, "xc"],
  [50, "l"],
  [40, "xl"],
  [10, "x"],
  [9, "ix"],
  [5, "v"],
  [4, "iv"],
  [1, "i"],
];

/** 14 → "xiv". Folios are set in lower-case, as in old printed books. */
export function toRoman(n: number): string {
  let out = "";
  let rest = Math.max(1, Math.floor(n));
  for (const [value, glyph] of ROMAN) {
    while (rest >= value) {
      out += glyph;
      rest -= value;
    }
  }
  return out;
}

/** One corner of the border: a quarter-flourish with a small rune-star. */
function CornerRune({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={`absolute h-[7cqmin] w-[7cqmin] ${className}`}
    >
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M2 38 V10 Q2 2 10 2 H38" />
        <path d="M8 32 V14 Q8 8 14 8 H32" opacity="0.55" />
        <path d="M14 14 l4 -6 l4 6 l-4 6 z" className="page-rune" />
      </g>
    </svg>
  );
}

export default function PageFrame({
  side,
  folio,
  pageLabel,
  head,
  bleed = false,
  tone,
  children,
}: {
  side: PageSide;
  /** The folio as printed — Roman numerals, or Myanmar digits. */
  folio: string;
  /** "Page 12" in the reader's language, for screen readers. */
  pageLabel: string;
  /** Running head — usually the chapter name. Omitted on title pages. */
  head?: string;
  /** Full-bleed plate: the content fills the page under the border. */
  bleed?: boolean;
  /** "dark": the last page, darker and more aged than the rest. */
  tone?: "dark";
  children: ReactNode;
}) {
  return (
    <div className={`book-page page-${side} ${tone === "dark" ? "page-dark" : ""} relative h-full w-full overflow-hidden`}>
      {/* The page itself: content, laid out in container units. */}
      <div
        className={
          bleed
            ? "absolute inset-0"
            : "absolute inset-x-[9cqmin] top-[10cqmin] bottom-[10cqmin] flex flex-col"
        }
      >
        {children}
      </div>

      {/* The gutter — paper curving down into the spine. */}
      <div aria-hidden="true" className="page-gutter pointer-events-none absolute inset-y-0" />

      {/* The border: two gold rules and a rune in every corner. */}
      <div
        aria-hidden="true"
        className="text-ember/70 pointer-events-none absolute inset-[3.2cqmin]"
      >
        <div className="border-ember/45 absolute inset-0 border" />
        <div className="border-ember/20 absolute inset-[1.2cqmin] border" />
        <CornerRune className="top-0 left-0" />
        <CornerRune className="top-0 right-0 rotate-90" />
        <CornerRune className="right-0 bottom-0 rotate-180" />
        <CornerRune className="bottom-0 left-0 -rotate-90" />
      </div>

      {head ? (
        <p
          aria-hidden="true"
          className={`font-epic text-ember/75 pointer-events-none absolute top-[5.6cqmin] text-[clamp(0.5rem,1.7cqmin,0.68rem)] tracking-[0.34em] uppercase ${
            side === "left"
              ? "left-[10cqmin]"
              : side === "right"
                ? "right-[10cqmin]"
                : "inset-x-0 text-center"
          }`}
        >
          {head}
        </p>
      ) : null}

      <p
        aria-label={pageLabel}
        className="font-epic text-ember text-glow-ember pointer-events-none absolute inset-x-0 bottom-[5.2cqmin] text-center text-[clamp(0.6rem,2cqmin,0.8rem)] tracking-[0.2em]"
      >
        · {folio} ·
      </p>
    </div>
  );
}
