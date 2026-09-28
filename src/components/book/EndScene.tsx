"use client";

/**
 * ============================================================================
 *  END SCENE — the book shut on the desk, and a portal burning beside it
 * ============================================================================
 *
 *  Shown after the reader turns past the colophon: Book.tsx slams the back
 *  board over the last page, the desk jolts, and this takes over — the
 *  closed book lying face-down (back cover up), candles in front of it, and
 *  an arched gate igniting beside it. The gate is the link to the developer
 *  website.
 *
 *  The portal's energy is layered gradients turned by CSS keyframes (rotate,
 *  scale, opacity — compositor only). Everything is sized in dvh/vw with
 *  min() so desk, book and portal always fit one screen: side by side when
 *  the screen is wide, stacked when it is tall.
 * ============================================================================
 */

import { motion, useReducedMotion } from "motion/react";

import Candles from "@/components/book/Candles";
import { DEVELOPER_PORTAL } from "@/config/navigation";
import { useDict } from "@/i18n/language";

const EASE = [0.22, 1, 0.36, 1] as const;

/* Sparks rising through the gate. Fixed values — no Math.random in render. */
const SPARKS = [
  [18, 0, 3.2], [30, 1.1, 2.6], [44, 0.4, 3.6], [56, 1.8, 2.9],
  [68, 0.9, 3.3], [80, 2.4, 2.7], [38, 2.9, 3.1], [62, 3.4, 2.5],
] as const;

function BackCover({ label }: { label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="book-leather relative aspect-[5/7] h-full rounded-l-md shadow-[0_30px_60px_-20px_rgb(0_0_0/0.9)]"
    >
      {/* Page block showing along the fore-edge (the book lies face-down). */}
      <div aria-hidden="true" className="book-pages-edge absolute inset-y-[1.5%] left-[-3.5%] w-[3.5%] rounded-l-sm" />
      <div aria-hidden="true" className="absolute inset-[6%] rounded-sm border border-[#c9a24a]/50" />
      <div aria-hidden="true" className="absolute inset-[8%] rounded-sm border border-[#c9a24a]/20" />
      <svg viewBox="0 0 100 100" aria-hidden="true" className="book-sigil-glow absolute top-1/2 left-1/2 w-[34%] -translate-x-1/2 -translate-y-1/2">
        <g fill="none" stroke="url(#end-gold)" strokeWidth="1.4">
          <circle cx="50" cy="50" r="46" />
          <circle cx="50" cy="50" r="30" opacity="0.6" />
          <path d="M50 4 V96 M4 50 H96" opacity="0.4" />
          <path d="M28 50 Q50 30 72 50 Q50 70 28 50 Z" />
          <circle cx="50" cy="50" r="5" fill="url(#end-gold)" stroke="none" />
        </g>
        <defs>
          <linearGradient id="end-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6e2a4" />
            <stop offset="0.5" stopColor="#c9a24a" />
            <stop offset="1" stopColor="#7a5a1e" />
          </linearGradient>
        </defs>
      </svg>
      <div className="book-sheen pointer-events-none absolute inset-0 rounded-l-md" />
    </div>
  );
}

export default function EndScene({
  onReadAgain,
  onLastPage,
}: {
  onReadAgain: () => void;
  onLastPage: () => void;
}) {
  const t = useDict();
  const reduce = useReducedMotion() ?? false;

  return (
    <div className="desk-wood fixed inset-0 z-[60] flex h-dvh w-screen flex-col items-center justify-center gap-[3dvh] overflow-hidden px-4 pb-[max(1rem,env(safe-area-inset-bottom))] landscape:flex-row landscape:gap-[6vw]">
      <div aria-hidden="true" className="candle-pool pointer-events-none absolute inset-0" />

      {/* ---------------- the closed book ---------------- */}
      <motion.div
        className="relative flex flex-col items-center"
        initial={reduce ? false : { opacity: 0, x: 40, rotate: 0 }}
        animate={{ opacity: 1, x: 0, rotate: -4 }}
        transition={{ duration: 0.9, ease: EASE }}
      >
        <div className="h-[min(38dvh,62vw)] landscape:h-[min(58dvh,40vw)]">
          <BackCover label={t.closed.backCover} />
        </div>
        <p className="font-epic text-ember text-glow-ember mt-[2dvh] text-[0.7rem] tracking-[0.4em] uppercase">
          {t.closed.finis}
        </p>
        <div className="mt-[1.4dvh] flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={onReadAgain} className="book-control font-epic px-4 text-[0.6rem] tracking-[0.2em] uppercase">
            ↺ {t.closed.readAgain}
          </button>
          <button type="button" onClick={onLastPage} className="book-control font-epic px-4 text-[0.6rem] tracking-[0.2em] uppercase">
            ‹ {t.closed.lastPage}
          </button>
        </div>
      </motion.div>

      {/* ---------------- the portal ---------------- */}
      <motion.a
        href={DEVELOPER_PORTAL.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${t.closed.portal} — ${t.closed.portalSub}`}
        className="group relative flex flex-col items-center focus-visible:outline-none"
        initial={reduce ? false : { opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, delay: 0.5, ease: EASE }}
      >
        <div className="portal relative aspect-[3/4] h-[min(34dvh,56vw)] landscape:h-[min(58dvh,36vw)]">
          {/* Light spilling onto the desk. */}
          <div aria-hidden="true" className="portal-spill absolute inset-x-[-40%] bottom-[-18%] h-[40%] rounded-[50%]" />
          {/* The gate's energy: two counter-rotating conic swirls and a core. */}
          <div aria-hidden="true" className="absolute inset-[7%] overflow-hidden rounded-t-full rounded-b-[12%]">
            <div className="portal-swirl portal-swirl-a absolute inset-[-40%]" />
            <div className="portal-swirl portal-swirl-b absolute inset-[-40%]" />
            <div className="portal-core absolute inset-0" />
            {SPARKS.map(([left, delay, duration], i) => (
              <span
                key={i}
                className="portal-spark absolute bottom-[4%] h-[1.6%] w-[1.6%] rounded-full"
                style={{ left: `${left}%`, animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
              />
            ))}
          </div>
          {/* The stone arch and its runes. */}
          <svg viewBox="0 0 150 200" aria-hidden="true" className="absolute inset-0 h-full w-full">
            <path
              d="M10 196 V76 Q10 6 75 6 Q140 6 140 76 V196"
              fill="none"
              stroke="#3a2c20"
              strokeWidth="14"
            />
            <path
              d="M10 196 V76 Q10 6 75 6 Q140 6 140 76 V196"
              fill="none"
              stroke="#d9b45a"
              strokeWidth="1.4"
              className="portal-rim"
            />
            {[[10, 150], [10, 110], [22, 44], [75, 8], [128, 44], [140, 110], [140, 150]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="3" fill="#9ff5da" className="corner-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />
            ))}
          </svg>
        </div>
        <span className="font-epic text-jade-glow text-glow-jade mt-[2dvh] text-center text-[0.72rem] tracking-[0.28em] uppercase transition-colors group-hover:text-white">
          {t.closed.portal} ↗
        </span>
        <span className="text-parchment/50 mt-1 font-sans text-[0.62rem] tracking-[0.12em]">{t.closed.portalSub}</span>
      </motion.a>

      {/* In front of the book and the gate: low, on the near edge of the desk. */}
      <Candles className="absolute bottom-[1.5dvh] left-[3vw] h-[11dvh] w-[min(30vw,9rem)] landscape:left-auto landscape:right-[4vw] landscape:h-[18dvh] landscape:w-[min(22vw,14rem)]" />
    </div>
  );
}
