"use client";

/**
 * ============================================================================
 *  VEGVÍSIR — the Icelandic wayfinder, the book's seal
 * ============================================================================
 *
 *  Eight staves radiating from a hub, each ending in its own terminal —
 *  tridents, forks, rings, crossbars — inside a double ring. The geometry is
 *  one list of stroke paths, so the same symbol can be:
 *
 *    gold    struck in gold leaf — the front cover, the title page, the
 *            spinner. A PRE-RENDERED IMAGE (public/images/vegvisir-gold.webp):
 *            this geometry with a metal gradient, embossed by an SVG lighting
 *            filter and wrapped in a warm glow. Live, that filter stack was
 *            re-rasterised whenever its layer scaled — the intro's 7× dive,
 *            the spinner's pulse — and cost frames on phones. The image is
 *            750 px square with the symbol in its central 600 px; re-bake it
 *            if the geometry changes;
 *    ink     plain strokes in currentColor — for the inked first page, where
 *            every path can be drawn on (motion pathLength, `data-ink`);
 *    ember   currentColor strokes, for anything tinted by its context.
 *
 *  Circles are written as paths so pathLength works on every piece alike.
 *  viewBox is 200 × 200, centre (100, 100).
 * ============================================================================
 */

import { motion } from "motion/react";

/** A circle as a path, starting at its top: pathLength-friendly. */
const ring = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} a${r} ${r} 0 1 1 0 ${2 * r} a${r} ${r} 0 1 1 0 ${-2 * r}`;

/* One stave per compass point, drawn pointing up (−y) from the hub; each is
   rotated into place. Shafts run from r = 16 to r = 70. */
const STAVES: readonly string[] = [
  /* trident */
  "M100 84 V18 M88 34 V22 M112 34 V22 M88 34 H112",
  /* crossed twice, ending in a ring */
  "M100 84 V27 M92 52 H108 M92 40 H108" + ring(100, 22, 5),
  /* fork, with a ringed crossbar below */
  "M100 84 V36 L90 22 M100 36 L110 22 M91 56 H109" + ring(88, 56, 3) + ring(112, 56, 3),
  /* crossbar with rings at both ends */
  "M100 84 V24 M89 24 H111" + ring(86, 24, 3.2) + ring(114, 24, 3.2) + "M94 46 H106",
  /* cup */
  "M100 84 V20 M90 26 V20 H110 V26 M93 44 H107 M93 52 H107",
  /* trident of rings */
  "M100 84 V36 M90 36 H110 M90 36 V28 M110 36 V28 M100 36 V26" +
    ring(90, 25, 3) +
    ring(110, 25, 3) +
    ring(100, 23, 3),
  /* ring on the shaft, capped */
  "M100 84 V59 M100 49 V20 M90 20 H110" + ring(100, 54, 5),
  /* branches, ending in a ring */
  "M100 84 V27 M100 56 L90 44 M100 56 L110 44 M100 44 L92 34 M100 44 L108 34" + ring(100, 22, 5),
];

const HUB = [ring(100, 100, 16), ring(100, 100, 4)];
const RINGS = [ring(100, 100, 92), ring(100, 100, 86)];
/* Studs between the staves, on the band between the two rings. */
const STUDS = Array.from({ length: 8 }, (_, i) => {
  const a = ((i + 0.5) * Math.PI) / 4;
  return ring(100 + Math.sin(a) * 89, 100 - Math.cos(a) * 89, 1.4);
});

/** The same symbol as canvas-ready path data: [path, rotation in degrees]
    about (100, 100). For textures drawn with Path2D (the desk's closed book). */
export const VEGVISIR_PATHS: readonly (readonly [string, number])[] = [
  ...[...RINGS, ...STUDS, ...HUB].map((d) => [d, 0] as const),
  ...STAVES.map((d, i) => [d, i * 45] as const),
];

export type VegvisirVariant = "gold" | "ink" | "ember";

export default function Vegvisir({
  variant = "gold",
  className = "",
  strokeWidth,
  drawOn = false,
}: {
  variant?: VegvisirVariant;
  className?: string;
  strokeWidth?: number;
  /** Every path starts undrawn and carries data-ink, for the parent to animate. */
  drawOn?: boolean;
}) {
  if (variant === "gold") {
    /* The image's glow runs 12.5% past the symbol on every side. */
    return (
      <span aria-hidden="true" className={`relative block aspect-square ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed decorative asset, no optimisation wanted */}
        <img
          src="/images/vegvisir-gold.webp"
          alt=""
          width={750}
          height={750}
          decoding="async"
          draggable={false}
          className="pointer-events-none absolute -inset-[12.5%] h-[125%] w-[125%] max-w-none select-none"
        />
      </span>
    );
  }

  const sw = strokeWidth ?? 2.4;
  const paths = [...RINGS, ...STUDS, ...HUB];
  const piece = (d: string, key: string, width?: number) =>
    drawOn ? (
      <motion.path key={key} data-ink d={d} strokeWidth={width} initial={{ pathLength: 0, opacity: 0 }} />
    ) : (
      <path key={key} d={d} strokeWidth={width} />
    );

  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className} overflow="visible">
      <g fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        {paths.map((d, i) => piece(d, `p${i}`, i < 2 ? sw * (i === 0 ? 0.8 : 0.45) : undefined))}
        {STAVES.map((d, i) => (
          <g key={`s${i}`} transform={`rotate(${i * 45} 100 100)`}>
            {piece(d, "s")}
          </g>
        ))}
      </g>
    </svg>
  );
}
