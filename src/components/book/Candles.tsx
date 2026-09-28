/**
 * ============================================================================
 *  CANDLES — the light on the desk
 * ============================================================================
 *
 *  Three beeswax candles with dripping wax and living flames, plus the warm
 *  pool of light they throw across the desk. Pure SVG + CSS: each flame and
 *  each halo is a transform/opacity keyframe (see "CANDLELIGHT" in
 *  globals.css), so they flicker on the compositor and cost the main thread
 *  nothing. Different durations and delays keep the three out of step, the
 *  way real flames never agree.
 *
 *  Sized in the parent's units via the `className` height — every part is a
 *  percentage of the candle it belongs to.
 * ============================================================================
 */

const CANDLES = [
  /* [height % of the row, flicker duration s, delay s] */
  [62, 2.3, 0],
  [100, 1.9, 0.6],
  [78, 2.7, 1.1],
] as const;

function Candle({ height, duration, delay }: { height: number; duration: number; delay: number }) {
  return (
    <div className="relative flex h-full flex-col items-center justify-end" style={{ width: "22%" }}>
      {/* The halo the flame throws on the air around it. */}
      <div
        aria-hidden="true"
        className="candle-halo pointer-events-none absolute left-1/2 aspect-square w-[520%] rounded-full"
        style={{
          bottom: `${height - 8}%`,
          animationDuration: `${duration * 1.6}s`,
          animationDelay: `${delay}s`,
        }}
      />
      {/* Flame: an outer glow, a body, and a pale blue root at the wick. */}
      <div
        aria-hidden="true"
        className="candle-flame relative w-[46%]"
        style={{ animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
      >
        <div className="candle-flame-body aspect-[1/2.4] w-full" />
      </div>
      <div aria-hidden="true" className="h-[3%] w-[5%] rounded-full bg-[#1a120b]" />
      {/* The wax, with drips. */}
      <svg
        viewBox="0 0 40 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="w-full"
        style={{ height: `${height * 0.72}%` }}
      >
        <defs>
          <linearGradient id="wax" x1="0" x2="1">
            <stop offset="0" stopColor="#8a6a3e" />
            <stop offset="0.35" stopColor="#e8d4a6" />
            <stop offset="0.6" stopColor="#d7bd86" />
            <stop offset="1" stopColor="#6e5230" />
          </linearGradient>
        </defs>
        <path
          d="M2 6 Q20 0 38 6 L38 100 L2 100 Z"
          fill="url(#wax)"
        />
        <path
          d="M6 6 Q8 22 10 18 Q12 30 14 8 M26 7 Q27 34 30 30 Q31 16 33 7"
          fill="#f1e2bb"
          opacity="0.85"
        />
      </svg>
      {/* The brass holder. */}
      <div
        aria-hidden="true"
        className="h-[7%] w-[150%] rounded-[50%] bg-[radial-gradient(ellipse_at_50%_30%,#e6c46e,#8a6424_60%,#3b2a0e)] shadow-[0_6px_14px_rgb(0_0_0/0.7)]"
      />
    </div>
  );
}

export default function Candles({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none flex items-end justify-center gap-[6%] ${className}`}>
      {CANDLES.map(([height, duration, delay], i) => (
        <Candle key={i} height={height} duration={duration} delay={delay} />
      ))}
    </div>
  );
}
