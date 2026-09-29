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

import Vegvisir from "@/components/mystic/Vegvisir";
import { switchLang, useDict, useLang } from "@/i18n/language";
import { LANGS } from "@/i18n/types";

/** Each language names itself, whichever is selected. */
const LANG_NAMES = { en: "English", my: "မြန်မာ" } as const;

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

/* ---------------------------------------------------------------------------
 * COMPONENT
 * ------------------------------------------------------------------------ */

export default function BookIntro() {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const t = useDict();
  const lang = useLang();
  const reduceMotion = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>("closed");
  /* True once the parchment flash fills the screen: from then on the desk
     lays itself out around the OPEN book, unseen, so the lamps are already
     in place when the light lifts. */
  const [covered, setCovered] = useState(false);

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
      setCovered(true);
      document.documentElement.dataset.bookReveal = "1";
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

    /* Behind the flash: hand the desk over to the open book and give it a
       moment (a few frames, even on a phone) to move the lamps. */
    setCovered(true);
    document.documentElement.dataset.bookReveal = "1";
    await new Promise((r) => window.setTimeout(r, 280));

    await animate(
      scope.current,
      { opacity: 0 },
      { duration: 0.9, ease: "easeOut" },
    );
    finish();
  }, [animate, finish, phase, reduceMotion, scope]);

  /** Enter without opening: a quick wash of parchment light, the open book
      and the desk's lamps set in place beneath it, and the light lifts —
      the same hand-off as the full opening, only brief. */
  const skip = useCallback(async () => {
    if (phase !== "closed" || !scope.current) return;
    setPhase("opening");
    animate("[data-hint]", { opacity: 0 }, { duration: 0.2 });
    await animate("[data-flash]", { opacity: 1 }, { duration: 0.28, ease: "easeIn" });
    setCovered(true);
    document.documentElement.dataset.bookReveal = "1";
    await new Promise((r) => window.setTimeout(r, 240));
    await animate(scope.current, { opacity: 0 }, { duration: 0.6, ease: "easeOut" });
    finish();
  }, [animate, finish, phase, scope]);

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
      className="book-intro pointer-events-none fixed inset-0 z-[100] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={t.intro.dialog}
      lang={lang}
    >
      {/* No background of its own: the book lies on the real WebGL desk
          (DeskScene), lit by its candles. Only a darkening at the edges of
          the room is added here. */}
      <div aria-hidden="true" data-atmos className="book-room-vignette pointer-events-none absolute inset-0" />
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

      {/* ---------------- THE BOOK, LYING ON THE DESK ----------------
          The foot of the screen belongs to the hint, so the book is centred
          in what is left. data-desk-caster lets the WebGL desk cast the
          book's shadow and set its candles around it. */}
      <div
        className="absolute inset-x-0 top-0 bottom-[7rem] flex items-center justify-center"
        style={{ perspective: "1800px" }}
      >
        <div className="relative" style={{ transformStyle: "preserve-3d" }}>
          <motion.div
            data-book
            data-desk-caster={covered ? undefined : "intro"}
            /* The dive scales the book 7×: the desk must not chase it. */
            data-desk-hold={phase !== "closed" && !covered ? "true" : undefined}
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
              {/* The Vegvísir, inked onto the first page stave by stave. */}
              <Vegvisir variant="ink" drawOn strokeWidth={2.2} className="w-[50%] text-[#4a2410]" />
              <motion.p
                data-page-text
                initial={{ opacity: 0 }}
                className="font-script mt-[8%] text-center text-[clamp(0.95rem,3.4vw,1.25rem)] leading-snug text-[#3b1d0c] italic"
              >
                {t.intro.firstPage}
              </motion.p>
              <motion.p
                data-page-text
                initial={{ opacity: 0 }}
                className="font-epic mt-2 text-center text-[0.55rem] tracking-[0.3em] text-[#6b4a2a] uppercase"
              >
                {t.intro.firstFolio}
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

                {/* The title, and right under it the language of the book. */}
                <div className="absolute inset-x-0 top-[11%] flex flex-col items-center px-[12%] text-center">
                  {/* Twenty flourished capitals: the tracking is kept tight
                      enough that the line holds on one row from the
                      narrowest phone cover (14rem) up; text-balance splits
                      it evenly should a fallback face run wider. */}
                  <p className="font-grimoire book-title-engraved text-[clamp(0.5rem,1.75vw,0.68rem)] leading-[1.5] tracking-[0.16em] text-balance uppercase">
                    {t.intro.titleLines[0]}
                  </p>
                  {/* The Myanmar title is much longer than the English one:
                      set a size smaller so it holds to two lines. */}
                  <p
                    className={`font-script book-title-engraved mt-1 leading-tight font-medium italic ${
                      lang === "my" ? "text-[clamp(0.85rem,3.1vw,1.15rem)]" : "text-[clamp(1.1rem,4.2vw,1.55rem)]"
                    }`}
                  >
                    {t.intro.titleLines[1]}
                  </p>
                  <span className="mt-2 h-px w-1/3 bg-[linear-gradient(90deg,transparent,#c9a24a,transparent)]" />
                </div>

                {/* The Vegvísir, struck in gold leaf and glowing. */}
                <div className="book-sigil-glow absolute top-[64%] left-1/2 w-[52%] -translate-x-1/2 -translate-y-1/2">
                  <Vegvisir variant="gold" className="h-full w-full" />
                </div>

                <div className="absolute inset-x-0 bottom-[10%] flex justify-center">
                  <span className="h-px w-1/3 bg-[linear-gradient(90deg,transparent,#c9a24a,transparent)]" />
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

              {/* The seal on the fore-edge — what you touch to open. Ripples
                  of light spread from it so the reader knows where to touch. */}
              <div
                data-seal
                className="book-seal absolute top-1/2 right-[-5%] grid h-[13%] aspect-square -translate-y-1/2 place-items-center rounded-full"
                style={{ transform: "translateZ(2px)" }}
              >
                <span aria-hidden="true" className="seal-ripple pointer-events-none absolute inset-0 rounded-full" />
                <span
                  aria-hidden="true"
                  className="seal-ripple pointer-events-none absolute inset-0 rounded-full"
                  style={{ animationDelay: "1.2s" }}
                />
                <span className="font-epic text-[clamp(0.7rem,2.4vw,0.95rem)] text-[#3a1a08]">
                  ᛗ
                </span>
              </div>

              {/* A wisp of light beside the fore-edge, pointing at the seal. */}
              <div
                data-hint
                aria-hidden="true"
                className="seal-pointer pointer-events-none absolute top-1/2 right-[-34%] w-[24%] -translate-y-1/2"
                style={{ transform: "translateZ(3px)" }}
              >
                <svg viewBox="0 0 80 40" className="seal-pointer-nudge block w-full overflow-visible">
                  <defs>
                    {/* userSpaceOnUse: a straight line has no height, and a
                        bounding-box gradient on it would not paint. */}
                    <linearGradient id="seal-wisp" gradientUnits="userSpaceOnUse" x1="78" y1="20" x2="10" y2="20">
                      <stop offset="0%" stopColor="#f6e2a4" stopOpacity="0" />
                      <stop offset="55%" stopColor="#f6e2a4" stopOpacity="0.55" />
                      <stop offset="100%" stopColor="#fff4d6" />
                    </linearGradient>
                  </defs>
                  {/* Its glow: the same strokes, wide and faint. */}
                  <g fill="none" stroke="#ffc870" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M60 20 H14 M24 8 L8 20 L24 32" strokeWidth="14" opacity="0.1" />
                    <path d="M60 20 H14 M24 8 L8 20 L24 32" strokeWidth="7" opacity="0.2" />
                  </g>
                  <path d="M78 20 H14" stroke="url(#seal-wisp)" strokeWidth="2.4" strokeLinecap="round" />
                  <path
                    d="M24 8 L8 20 L24 32"
                    fill="none"
                    stroke="#fff4d6"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="8" cy="20" r="2.2" fill="#fff8e6" />
                </svg>
              </div>
            </motion.div>
          </motion.div>

          {/* The actual control. A flat, invisible button over the book so
              focus, taps and screen readers never deal with 3D transforms;
              the book itself ignores the pointer. */}
          <button
            type="button"
            onClick={() => void open()}
            disabled={phase !== "closed"}
            aria-label={t.intro.open}
            className="pointer-events-auto absolute inset-0 z-10 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#c9a24a]"
          />

        </div>
      </div>

      {/* ---------------- LANGUAGE, tooled into the cover ----------------
          The two names are worked into the leather under the title: blind-
          tooled (pressed, unlit) when not chosen, gold leaf when chosen —
          choosing one lays the leaf into its letters.

          It lives in a separate layer, a twin of the book's box, rather than
          inside the 3D book (inside, the browser paints it behind the cover
          and hit-tests it inconsistently) — but given the SAME perspective,
          tilt and depth as the cover, so it lies in the leather's plane and
          not flat on the screen. It fades with the hint as the book opens. */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 bottom-[7rem] z-20 flex items-center justify-center"
        style={{ perspective: "1800px" }}
      >
        <div
          className="relative aspect-[5/7] w-[clamp(14rem,58vw,21rem)]"
          style={{ transform: `rotateX(10deg) rotateY(20deg) translateZ(${T / 2 + 1}px)` }}
        >
          <div
            data-hint
            role="group"
            aria-label={t.ui.language}
            className={`pointer-events-auto absolute left-1/2 flex ${lang === "my" ? "top-[31%]" : "top-[25%]"} -translate-x-1/2 items-center gap-[0.35rem]`}
          >
            {LANGS.map((l, i) => (
              <span key={l} className="flex items-center gap-[0.35rem]">
                {i > 0 ? <span aria-hidden="true" className="cover-lang-diamond" /> : null}
                <button
                  type="button"
                  lang={l}
                  aria-pressed={lang === l}
                  onClick={() => switchLang(l)}
                  className={`cover-lang-btn text-[clamp(0.58rem,1.9vw,0.72rem)] whitespace-nowrap ${
                    l === "en" ? "font-epic tracking-[0.22em] uppercase" : "font-myanmar"
                  }`}
                >
                  <span className="cover-lang-blind">{LANG_NAMES[l]}</span>
                  <span aria-hidden="true" className="cover-lang-gold">
                    {LANG_NAMES[l]}
                  </span>
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ---------------- HINT + SKIP ---------------- */}
      <div
        data-hint
        className="absolute inset-x-0 bottom-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-4 px-6 text-center"
      >
        <p className="font-epic text-ember text-glow-ember ember-breathe text-[0.62rem] tracking-[0.34em] uppercase">
          {t.intro.touchSeal}
        </p>
        <button
          type="button"
          onClick={() => void skip()}
          className="pointer-events-auto font-sans text-[0.6rem] tracking-[0.24em] text-[#e8dcc2]/40 uppercase transition-colors hover:text-[#e8dcc2]/80"
        >
          {t.intro.skip}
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
