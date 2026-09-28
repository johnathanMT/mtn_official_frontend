"use client";

/**
 * ============================================================================
 *  BOOK INTRO — the closed spellbook that opens into the site
 * ============================================================================
 *
 *  WHY CSS 3D + MOTION, NOT A WEBGL BOOK
 *  ---------------------------------------------------------------------------
 *  The home page already runs two WebGL canvases, and GPU memory is what was
 *  crashing tabs (see src/hooks/useCanvasGuard.ts). A third context for the
 *  intro would land at the worst possible moment — while the hero's GLBs are
 *  decoding. A book is six flat planes, which is exactly what CSS 3D
 *  transforms are for: the browser composites them on the GPU with no
 *  context, no shaders, no model download, and the type stays razor sharp at
 *  any zoom. Motion's useAnimate sequences the opening; every property it
 *  touches is a transform or opacity, so the whole thing stays on the
 *  compositor at 60 FPS on phones.
 *
 *  THE SEQUENCE
 *    1. idle     the book floats and breathes; the seal pulses
 *    2. break    the seal flares and vanishes
 *    3. open     the book turns to face you; the cover swings open on its
 *                spine while the spread slides to centre; a sigil inks
 *                itself onto the first page
 *    4. enter    the camera dives into the page until parchment light fills
 *                the screen, then the light lifts and you are on the home
 *                page — inside the book
 *
 *  ONCE PER SESSION. The flag lives in sessionStorage. An inline script in
 *  layout.tsx reads it before this markup is painted and sets
 *  <html data-book="open">, which hides the overlay in CSS — so a reload or a
 *  client navigation back to "/" never flashes the closed book. The same CSS
 *  locks page scroll while the book is closed, with no JavaScript.
 *
 *  The overlay is server-rendered on top of the real home page, so crawlers
 *  and the LCP image still get the page underneath.
 * ============================================================================
 */

import { useCallback, useEffect, useState } from "react";
import { motion, useAnimate, useReducedMotion } from "motion/react";

/** Keep in sync with BOOK_SEEN_SCRIPT in src/app/layout.tsx. */
const BOOK_STORAGE_KEY = "mtn:book";

/** Book thickness in px — the distance between the covers. */
const T = 26;

const EASE_TURN = [0.65, 0, 0.35, 1] as const;
const EASE_COVER = [0.7, 0, 0.25, 1] as const;
const EASE_DIVE = [0.7, 0, 0.84, 0] as const;

/* Dust in the lamplight. Fixed values, never Math.random — the server and
   the client must render identical markup. [left %, delay s, duration s, size px] */
const MOTES = [
  [8, 0, 11, 2],
  [16, 3.2, 14, 3],
  [23, 6.1, 12, 2],
  [31, 1.4, 16, 2],
  [38, 8.3, 13, 3],
  [46, 4.6, 15, 2],
  [53, 2.2, 12, 2],
  [61, 7.4, 14, 3],
  [68, 0.8, 17, 2],
  [74, 5.5, 13, 2],
  [81, 9.1, 15, 3],
  [88, 3.9, 12, 2],
  [93, 6.8, 16, 2],
  [12, 10.2, 18, 2],
  [57, 11.5, 14, 2],
  [85, 12.6, 13, 2],
] as const;

type Phase = "closed" | "opening" | "done";

/* ---------------------------------------------------------------------------
 * ORNAMENTS
 * ------------------------------------------------------------------------ */

/** Gold filigree for one corner; rotated into the other three. */
function Corner({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 60 60"
      aria-hidden="true"
      className={`absolute h-[18%] w-[18%] ${className}`}
    >
      <g fill="none" stroke="url(#book-gold)" strokeWidth="1.2">
        <path d="M4 56 V14 Q4 4 14 4 H56" />
        <path d="M10 50 V18 Q10 10 18 10 H50" opacity="0.6" />
        <path d="M4 26 Q18 26 18 12" />
        <path d="M26 4 Q26 18 12 18" />
        <circle cx="16" cy="16" r="3" />
        <path d="M22 22 L30 30" opacity="0.7" />
      </g>
    </svg>
  );
}

/** The cover's central seal-sigil: circles, a star of two squares, runes. */
function CoverSigil() {
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className="h-full w-full">
      <g fill="none" stroke="url(#book-gold)">
        <circle cx="100" cy="100" r="92" strokeWidth="1.4" />
        <circle cx="100" cy="100" r="84" strokeWidth="0.6" opacity="0.7" />
        {ticks.map((deg) => (
          <line
            key={deg}
            x1="100"
            y1="10"
            x2="100"
            y2={deg % 45 === 0 ? 22 : 16}
            strokeWidth={deg % 45 === 0 ? 1.4 : 0.7}
            transform={`rotate(${deg} 100 100)`}
          />
        ))}
        <rect x="45" y="45" width="110" height="110" strokeWidth="1" />
        <rect
          x="45"
          y="45"
          width="110"
          height="110"
          strokeWidth="1"
          transform="rotate(45 100 100)"
        />
        <circle cx="100" cy="100" r="40" strokeWidth="1.2" />
        {/* An eye in a crescent — the watcher of the journal. */}
        <path d="M70 100 Q100 76 130 100 Q100 124 70 100 Z" strokeWidth="1.3" />
        <circle cx="100" cy="100" r="8" fill="url(#book-gold)" stroke="none" />
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------------------
 * COMPONENT
 * ------------------------------------------------------------------------ */

export default function BookIntro() {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduceMotion = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>("closed");

  const finish = useCallback(() => {
    try {
      sessionStorage.setItem(BOOK_STORAGE_KEY, "open");
    } catch {
      /* Private mode or blocked storage: the book simply shows next time. */
    }
    document.documentElement.dataset.book = "open";
    setPhase("done");
  }, []);

  const open = useCallback(async () => {
    if (phase !== "closed" || !scope.current) return;
    setPhase("opening");

    if (reduceMotion) {
      await animate(scope.current, { opacity: 0 }, { duration: 0.5 });
      finish();
      return;
    }

    animate("[data-hint]", { opacity: 0 }, { duration: 0.3 });

    /* 2 · the seal breaks */
    await animate(
      "[data-seal]",
      { scale: [1, 1.4, 0], opacity: [1, 1, 0] },
      { duration: 0.55, ease: "easeIn" },
    );

    /* 3 · the book turns to you and opens */
    await Promise.all([
      animate(
        "[data-book]",
        { rotateX: 0, rotateY: 0, x: "50%" },
        { duration: 1.4, ease: EASE_TURN },
      ),
      animate(
        "[data-cover]",
        { rotateY: -168 },
        { duration: 1.6, ease: EASE_COVER, delay: 0.1 },
      ),
      animate(
        "[data-ink]",
        { pathLength: [0, 1], opacity: [0, 1] },
        { duration: 1.5, delay: 0.55, ease: "easeInOut" },
      ),
      animate(
        "[data-page-text]",
        { opacity: [0, 1] },
        { duration: 0.8, delay: 1.1 },
      ),
    ]);

    /* 4 · the dive into the page */
    await Promise.all([
      animate("[data-book]", { scale: 7 }, { duration: 1.3, ease: EASE_DIVE }),
      animate(
        "[data-flash]",
        { opacity: 1 },
        { duration: 1.05, delay: 0.3, ease: "easeIn" },
      ),
      animate("[data-atmos]", { opacity: 0 }, { duration: 0.6 }),
    ]);

    await animate(
      scope.current,
      { opacity: 0 },
      { duration: 0.9, ease: "easeOut" },
    );
    finish();
  }, [animate, finish, phase, reduceMotion, scope]);

  /* Enter, Space or Escape opens the book from anywhere — without moving
     focus onto it, which would paint a focus ring around a 3D object the
     ring cannot follow. Skipped once the session flag has hidden it. */
  useEffect(() => {
    if (phase !== "closed") return;
    const onKey = (e: KeyboardEvent) => {
      if (document.documentElement.dataset.book === "open") return;
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        void open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, phase]);

  if (phase === "done") return null;

  return (
    <div
      ref={scope}
      className="book-intro bg-void fixed inset-0 z-[100] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="A Mastery Journey of Myo Thant — a closed book"
    >
      {/* One shared gold gradient for every SVG ornament on the page. */}
      <svg aria-hidden="true" className="absolute h-0 w-0">
        <defs>
          <linearGradient id="book-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f6e2a4" />
            <stop offset="45%" stopColor="#c9a24a" />
            <stop offset="100%" stopColor="#7a5a1e" />
          </linearGradient>
        </defs>
      </svg>

      {/* ---------------- ATMOSPHERE ---------------- */}
      <div data-atmos className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 55% at 50% 48%, rgb(58 30 12 / 0.55) 0%, rgb(6 8 11 / 0) 70%), radial-gradient(120% 90% at 50% 110%, rgb(94 11 21 / 0.35) 0%, rgb(6 8 11 / 0) 60%)",
          }}
        />
        <div className="book-aura absolute top-1/2 left-1/2 h-[min(46rem,120vw)] w-[min(46rem,120vw)] rounded-full" />
        {MOTES.map(([left, delay, duration, size], i) => (
          <span
            key={i}
            className="book-mote absolute bottom-[-4%] rounded-full"
            style={{
              left: `${left}%`,
              width: size,
              height: size,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
            }}
          />
        ))}
      </div>

      {/* ---------------- THE BOOK ---------------- */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ perspective: "1800px" }}
      >
        <div
          className={`relative ${phase === "closed" ? "book-float" : ""}`}
          style={{ transformStyle: "preserve-3d" }}
        >
          <motion.div
            data-book
            className="pointer-events-none relative aspect-[5/7] w-[clamp(14rem,58vw,21rem)]"
            style={{
              transformStyle: "preserve-3d",
              rotateX: 10,
              rotateY: 20,
            }}
          >
            {/* Back cover */}
            <div
              className="book-leather absolute inset-0 rounded-r-md"
              style={{ transform: `translateZ(${-T / 2}px)` }}
            />

            {/* Page block — the four exposed edges */}
            <div
              className="book-pages-edge absolute top-[1.5%] right-0 h-[97%]"
              style={{
                width: T,
                transformOrigin: "right center",
                transform: `translateZ(${-T / 2}px) rotateY(90deg)`,
              }}
            />
            <div
              className="book-pages-edge-h absolute bottom-0 left-0 w-[98.5%]"
              style={{
                height: T,
                transformOrigin: "bottom center",
                transform: `translateZ(${-T / 2}px) rotateX(-90deg)`,
              }}
            />
            <div
              className="book-pages-edge-h absolute top-0 left-0 w-[98.5%]"
              style={{
                height: T,
                transformOrigin: "top center",
                transform: `translateZ(${-T / 2}px) rotateX(90deg)`,
              }}
            />

            {/* Spine */}
            <div
              className="book-leather absolute top-0 left-0 h-full"
              style={{
                width: T,
                transformOrigin: "left center",
                transform: `translateZ(${-T / 2}px) rotateY(-90deg)`,
              }}
            >
              {[14, 30, 70, 86].map((top) => (
                <span
                  key={top}
                  className="absolute inset-x-0 h-[3px] bg-[linear-gradient(90deg,#7a5a1e,#f0c96a,#7a5a1e)]"
                  style={{ top: `${top}%` }}
                />
              ))}
            </div>

            {/* First page — revealed when the cover swings away */}
            <div
              className="book-parchment absolute inset-y-[1.5%] right-[1.5%] left-0 flex flex-col items-center justify-center overflow-hidden rounded-r-sm px-[10%]"
              style={{ transform: `translateZ(${T / 2 - 1}px)` }}
            >
              <svg viewBox="0 0 120 120" aria-hidden="true" className="w-[46%]">
                <g
                  fill="none"
                  stroke="#4a2410"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                >
                  <motion.circle
                    data-ink
                    cx="60"
                    cy="60"
                    r="52"
                    initial={{ pathLength: 0, opacity: 0 }}
                  />
                  <motion.path
                    data-ink
                    d="M60 12 L101 84 L19 84 Z"
                    initial={{ pathLength: 0, opacity: 0 }}
                  />
                  <motion.path
                    data-ink
                    d="M60 108 L19 36 L101 36 Z"
                    initial={{ pathLength: 0, opacity: 0 }}
                  />
                  <motion.circle
                    data-ink
                    cx="60"
                    cy="60"
                    r="14"
                    initial={{ pathLength: 0, opacity: 0 }}
                  />
                </g>
              </svg>
              <motion.p
                data-page-text
                initial={{ opacity: 0 }}
                className="font-script mt-[8%] text-center text-[clamp(0.95rem,3.4vw,1.25rem)] leading-snug text-[#3b1d0c] italic"
              >
                Here begins the journey.
              </motion.p>
              <motion.p
                data-page-text
                initial={{ opacity: 0 }}
                className="font-epic mt-2 text-center text-[0.55rem] tracking-[0.3em] text-[#6b4a2a] uppercase"
              >
                Folio I
              </motion.p>
            </div>

            {/* Front cover — swings on the spine */}
            <motion.div
              data-cover
              className="absolute inset-0"
              style={{
                transformStyle: "preserve-3d",
                transformOrigin: "left center",
                z: T / 2,
                rotateY: 0,
              }}
            >
              {/* Outside */}
              <div
                className="book-leather absolute inset-0 overflow-hidden rounded-r-md"
                style={{ backfaceVisibility: "hidden" }}
              >
                <div className="absolute inset-[5%] rounded-sm border border-[#c9a24a]/60" />
                <div className="absolute inset-[7%] rounded-sm border border-[#c9a24a]/25" />
                <Corner className="top-[5%] left-[5%]" />
                <Corner className="top-[5%] right-[5%] rotate-90" />
                <Corner className="right-[5%] bottom-[5%] rotate-180" />
                <Corner className="bottom-[5%] left-[5%] -rotate-90" />

                <div className="absolute inset-x-0 top-[13%] flex flex-col items-center px-[12%] text-center">
                  <p className="font-epic book-gold-text text-[clamp(0.55rem,1.9vw,0.72rem)] tracking-[0.34em] uppercase">
                    A Mastery Journey
                  </p>
                  <span className="mt-2 h-px w-1/3 bg-[linear-gradient(90deg,transparent,#c9a24a,transparent)]" />
                </div>

                <div className="book-sigil-glow absolute top-1/2 left-1/2 w-[58%] -translate-x-1/2 -translate-y-1/2">
                  <CoverSigil />
                </div>

                <div className="absolute inset-x-0 bottom-[13%] flex flex-col items-center px-[10%] text-center">
                  <span className="mb-2 h-px w-1/3 bg-[linear-gradient(90deg,transparent,#c9a24a,transparent)]" />
                  <p className="font-script book-gold-text text-[clamp(1.1rem,4.2vw,1.55rem)] leading-none italic">
                    of Myo Thant
                  </p>
                </div>

                {/* Sheen that slides across the leather */}
                <div className="book-sheen pointer-events-none absolute inset-0" />
              </div>

              {/* Inside — the endpaper, seen once the cover has turned */}
              <div
                className="book-endpaper absolute inset-0 flex items-center justify-center rounded-l-md"
                style={{
                  transform: "rotateY(180deg)",
                  backfaceVisibility: "hidden",
                }}
              >
                <p className="font-epic text-[0.6rem] tracking-[0.3em] text-[#e8dcc2]/70 uppercase">
                  Ex Libris · Myo Thant
                </p>
              </div>

              {/* The seal on the fore-edge — what you touch to open */}
              <div
                data-seal
                className="book-seal absolute top-1/2 right-[-5%] grid h-[13%] aspect-square -translate-y-1/2 place-items-center rounded-full"
                style={{ transform: "translateZ(2px)" }}
              >
                <span className="font-epic text-[clamp(0.7rem,2.4vw,0.95rem)] text-[#3a1a08]">
                  ᛗ
                </span>
              </div>
            </motion.div>
          </motion.div>

          {/* The actual control. A flat, invisible button over the book so
              focus, taps and screen readers never deal with 3D transforms.
              Inside a preserve-3d parent the browser depth-sorts by z, not
              z-index, so it is lifted in front of the cover explicitly — and
              the book itself ignores the pointer. */}
          <button
            style={{ transform: "translateZ(120px)" }}
            type="button"
            onClick={() => void open()}
            disabled={phase !== "closed"}
            aria-label="Open the book and enter"
            className="absolute inset-0 z-10 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#c9a24a]"
          />
        </div>
      </div>

      {/* ---------------- HINT + SKIP ---------------- */}
      <div
        data-hint
        className="absolute inset-x-0 bottom-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-4 px-6 text-center"
      >
        <p className="font-epic text-ember text-glow-ember ember-breathe text-[0.62rem] tracking-[0.34em] uppercase">
          Touch the seal to open the book
        </p>
        <button
          type="button"
          onClick={() => {
            if (phase !== "closed") return;
            setPhase("opening");
            void animate(scope.current, { opacity: 0 }, { duration: 0.4 }).then(
              finish,
            );
          }}
          className="font-sans text-[0.6rem] tracking-[0.24em] text-[#e8dcc2]/40 uppercase transition-colors hover:text-[#e8dcc2]/80"
        >
          Enter without opening
        </button>
      </div>

      {/* Parchment light that swallows the screen at the end of the dive */}
      <div
        data-flash
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, #fff8e6 0%, #e8dcc2 55%, #c9b48a 100%)",
        }}
      />
    </div>
  );
}
