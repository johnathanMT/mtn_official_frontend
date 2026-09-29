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
 *    gold    struck in gold leaf: a metal gradient, embossed by an SVG
 *            lighting filter (specular highlight raking from the top-left),
 *            and a warm glow around it — the front cover, the spinner;
 *    ink     plain strokes in currentColor — for the inked first page, where
 *            every path can be drawn on (motion pathLength, `data-ink`);
 *    ember   currentColor with a glow — the title page inside the book.
 *
 *  Circles are written as paths so pathLength works on every piece alike.
 *  viewBox is 200 × 200, centre (100, 100).
 * ============================================================================
 */

import { useId } from "react";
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
  className,
  strokeWidth,
  drawOn = false,
}: {
  variant?: VegvisirVariant;
  className?: string;
  strokeWidth?: number;
  /** Every path starts undrawn and carries data-ink, for the parent to animate. */
  drawOn?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const gold = variant === "gold";
  const sw = strokeWidth ?? (gold ? 4.2 : 2.4);

  const paths = [...RINGS, ...STUDS, ...HUB];
  const piece = (d: string, key: string, width?: number) =>
    drawOn ? (
      <motion.path key={key} data-ink d={d} strokeWidth={width} initial={{ pathLength: 0, opacity: 0 }} />
    ) : (
      <path key={key} d={d} strokeWidth={width} />
    );

  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className} overflow="visible">
      {gold ? (
        <defs>
          <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff1c4" />
            <stop offset="28%" stopColor="#e7c267" />
            <stop offset="55%" stopColor="#b58a32" />
            <stop offset="78%" stopColor="#f0cf7c" />
            <stop offset="100%" stopColor="#7a5718" />
          </linearGradient>
          {/* Struck gold: the strokes' own alpha, blurred, becomes a height
              map; a point light rakes across it for the specular edge; a
              wide soft bloom behind is the glow. */}
          <filter id={`${id}-emboss`} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="1.4" result="height" />
            <feSpecularLighting
              in="height"
              surfaceScale="4"
              specularConstant="1.1"
              specularExponent="24"
              lightingColor="#fff6dc"
              result="spec"
            >
              <fePointLight x="-40" y="-60" z="160" />
            </feSpecularLighting>
            <feComposite in="spec" in2="SourceAlpha" operator="in" result="shine" />
            <feComposite in="SourceGraphic" in2="shine" operator="arithmetic" k1="0" k2="1" k3="0.9" k4="0" result="lit" />
            {/* A hairline of shadow below-right: the stroke stands proud. */}
            <feOffset in="SourceAlpha" dx="1.2" dy="1.6" result="drop" />
            <feFlood floodColor="#1a0a02" floodOpacity="0.7" />
            <feComposite in2="drop" operator="in" result="shadow" />
            <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="bloomA" />
            <feFlood floodColor="#ffb347" floodOpacity="0.75" />
            <feComposite in2="bloomA" operator="in" result="bloom" />
            <feMerge>
              <feMergeNode in="bloom" />
              <feMergeNode in="shadow" />
              <feMergeNode in="lit" />
            </feMerge>
          </filter>
        </defs>
      ) : null}
      <g
        fill="none"
        stroke={gold ? `url(#${id}-metal)` : "currentColor"}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={gold ? `url(#${id}-emboss)` : undefined}
      >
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
