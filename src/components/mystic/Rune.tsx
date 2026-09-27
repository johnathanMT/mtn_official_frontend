/**
 * Elder Futhark runes, drawn as strokes — the alphabet of the runic tarot on
 * the Fortune page. SVG rather than Unicode (U+16A0…) because the Runic block
 * is missing from most Android and many Linux font stacks, where it renders
 * as empty boxes. Straight-line glyphs cost a few bytes each as paths.
 *
 * viewBox is 24 × 40: runes are tall and narrow, cut for carving along wood.
 */

export const RUNES = {
  /** ᚨ Ansuz — the message, the messenger's mouth. */
  ansuz: "M8 4 V36 M8 4 L18 12 M8 14 L18 22",
  /** ᛁ Isa — ice, stillness, the frozen frame. */
  isa: "M12 4 V36",
  /** ᚷ Gebo — the gift, exchange. */
  gebo: "M5 6 L19 34 M19 6 L5 34",
  /** ᛚ Laguz — water, the current, flow. */
  laguz: "M9 4 V36 M9 4 L19 14",
  /** ᚱ Raidho — the journey, the ride. */
  raidho: "M7 4 V36 M7 4 L17 11 L7 19 L18 36",
  /** ᚲ Kenaz — the torch, the light that makes things visible. */
  kenaz: "M18 8 L7 20 L18 32",
  /** ᛞ Dagaz — daybreak, the breakthrough. */
  dagaz: "M4 6 V34 M20 6 V34 M4 6 L20 34 M20 6 L4 34",
  /** ᛈ Perthro — the lot-cup, fate, what is not yet revealed. */
  perthro: "M7 4 V36 M7 4 L14 11 L19 6 M7 36 L14 29 L19 34",
} as const;

export type RuneName = keyof typeof RUNES;

export default function Rune({
  name,
  className = "h-10 w-6",
  strokeWidth = 1.6,
}: {
  name: RuneName;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 40"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={className}
    >
      <path d={RUNES[name]} />
    </svg>
  );
}
