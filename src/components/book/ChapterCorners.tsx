"use client";

/**
 * ============================================================================
 *  CHAPTER CORNERS — the desk changes with the chapter you are reading
 * ============================================================================
 *
 *    About the Author   an inkwell, and two quills that sway as if mid-word
 *    Adventure          a rolled map that unfurls, a magnifying glass that
 *                       sweeps and glints
 *    Art                statues and a relic that materialise out of the dark
 *    Tech               Norse runes lighting in sequence, a compass whose
 *                       needle hunts for north, a Tree of Life breathing light
 *    Fortune            bats crossing the spread, fog drifting over the desk
 *
 *  Drawn as gold line-art SVG to match the page borders. On a spread they
 *  sit on the desk around the book, clear of the text; on a phone (no desk
 *  showing) only small pieces appear in the page corners, plus the bats and
 *  fog. Pieces enter/leave with Motion when the chapter changes; the loops
 *  are CSS keyframes on transform and opacity only (globals.css, "CHAPTER
 *  CORNERS"), so they run on the compositor. pointer-events: none throughout.
 * ============================================================================
 */

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

import Rune from "@/components/mystic/Rune";
import type { ChapterId } from "@/config/navigation";

const GOLD = "#d9b45a";

/* ---------------------------------------------------------------------------
 * THE PIECES
 * ------------------------------------------------------------------------ */

function Inkwell() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      <g fill="none" stroke={GOLD} strokeWidth="1.6">
        <path d="M30 40 Q30 32 38 32 H62 Q70 32 70 40 L78 86 Q78 94 70 94 H30 Q22 94 22 86 Z" fill="#0d0a08" />
        <path d="M40 32 V22 H60 V32" fill="#0d0a08" />
        <path d="M36 22 H64" />
        <path d="M30 60 H70" opacity="0.5" />
        <path d="M34 48 Q50 44 66 48" opacity="0.4" />
        <ellipse cx="50" cy="22" rx="10" ry="2" fill="#1b1030" />
      </g>
      <circle cx="44" cy="62" r="3" fill={GOLD} className="corner-twinkle" />
    </svg>
  );
}

function Quill({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 60 160" className={`h-full w-full ${flip ? "-scale-x-100" : ""}`}>
      <g className="corner-sway" style={{ transformOrigin: "30px 150px" }}>
        <path d="M30 150 L34 20" stroke={GOLD} strokeWidth="1.4" />
        <path
          d="M34 20 Q58 40 44 92 Q40 110 33 128 Q22 96 22 64 Q22 34 34 20 Z"
          fill="rgb(232 220 194 / 0.12)"
          stroke={GOLD}
          strokeWidth="1.2"
        />
        {[40, 52, 64, 76, 88, 100].map((y) => (
          <path key={y} d={`M33 ${y} Q44 ${y - 8} 50 ${y - 4}`} stroke={GOLD} strokeWidth="0.7" opacity="0.6" />
        ))}
        <path d="M30 150 L28 158" stroke="#0d0a08" strokeWidth="2" />
      </g>
    </svg>
  );
}

function RolledMap() {
  return (
    <svg viewBox="0 0 160 90" className="h-full w-full">
      <g className="corner-unfurl" style={{ transformOrigin: "18px 45px" }}>
        <path d="M18 14 H140 V76 H18 Z" fill="#2a1f14" stroke={GOLD} strokeWidth="1.2" />
        <path d="M36 60 Q60 30 84 48 T132 30" stroke={GOLD} strokeWidth="1.2" strokeDasharray="4 4" fill="none" />
        <path d="M122 22 l8 8 m0 -8 l-8 8" stroke="#c86571" strokeWidth="2" />
        <path d="M44 28 l6 -8 l6 8 M60 36 l5 -7 l5 7" stroke={GOLD} strokeWidth="1" fill="none" opacity="0.7" />
        <circle cx="36" cy="60" r="2.4" fill={GOLD} />
      </g>
      <rect x="6" y="8" width="16" height="74" rx="8" fill="#3b2a18" stroke={GOLD} strokeWidth="1.4" />
      <rect x="136" y="8" width="16" height="74" rx="8" fill="#3b2a18" stroke={GOLD} strokeWidth="1.4" />
    </svg>
  );
}

function Magnifier() {
  return (
    <svg viewBox="0 0 120 120" className="corner-sweep h-full w-full" style={{ transformOrigin: "60px 60px" }}>
      <defs>
        <radialGradient id="lens" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="rgb(255 244 214 / 0.35)" />
          <stop offset="1" stopColor="rgb(255 244 214 / 0.03)" />
        </radialGradient>
      </defs>
      <circle cx="48" cy="48" r="34" fill="url(#lens)" stroke={GOLD} strokeWidth="3" />
      <circle cx="48" cy="48" r="28" fill="none" stroke={GOLD} strokeWidth="0.8" opacity="0.5" />
      <path d="M72 72 L108 108" stroke="#3b2a18" strokeWidth="10" strokeLinecap="round" />
      <path d="M72 72 L108 108" stroke={GOLD} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M30 36 Q36 26 48 24" stroke="white" strokeWidth="2.4" fill="none" className="corner-twinkle" />
    </svg>
  );
}

function Bust() {
  return (
    <svg viewBox="0 0 100 140" className="h-full w-full">
      <g fill="rgb(232 220 194 / 0.08)" stroke={GOLD} strokeWidth="1.3">
        <path d="M50 12 Q68 12 68 34 Q68 52 58 60 L60 72 Q84 78 86 104 H14 Q16 78 40 72 L42 60 Q32 52 32 34 Q32 12 50 12 Z" />
        <path d="M40 30 Q44 26 48 30 M52 30 Q56 26 60 30" />
        <path d="M46 44 Q50 48 54 44" />
        <path d="M24 104 H76 V116 H24 Z M18 116 H82 V128 H18 Z" />
      </g>
    </svg>
  );
}

function Relic() {
  return (
    <svg viewBox="0 0 90 140" className="h-full w-full">
      <g fill="rgb(232 220 194 / 0.08)" stroke={GOLD} strokeWidth="1.3">
        {/* A small stupa on a plinth — the site's own golden pagoda. */}
        <path d="M45 6 L48 26 L42 26 Z" />
        <path d="M36 26 H54 L58 40 H32 Z" />
        <path d="M45 40 Q70 46 70 72 H20 Q20 46 45 40 Z" />
        <path d="M14 72 H76 V84 H14 Z M8 84 H82 V98 H8 Z M4 98 H86 V112 H4 Z" />
      </g>
      <circle cx="45" cy="8" r="2.4" fill={GOLD} className="corner-twinkle" />
    </svg>
  );
}

function Compass() {
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full">
      <circle cx="60" cy="60" r="52" fill="#0d0a08" stroke={GOLD} strokeWidth="2.4" />
      <circle cx="60" cy="60" r="44" fill="none" stroke={GOLD} strokeWidth="0.8" opacity="0.6" />
      {Array.from({ length: 16 }, (_, i) => (
        <line
          key={i}
          x1="60"
          y1="18"
          x2="60"
          y2={i % 4 === 0 ? 28 : 23}
          stroke={GOLD}
          strokeWidth={i % 4 === 0 ? 1.6 : 0.8}
          transform={`rotate(${i * 22.5} 60 60)`}
        />
      ))}
      <text x="60" y="40" textAnchor="middle" fontSize="9" fill={GOLD} fontFamily="serif">
        N
      </text>
      <g className="corner-needle" style={{ transformOrigin: "60px 60px" }}>
        <path d="M60 30 L66 60 L60 90 L54 60 Z" fill="#8a2230" stroke={GOLD} strokeWidth="0.8" />
        <path d="M60 60 L66 60 L60 90 L54 60 Z" fill="#e8dcc2" opacity="0.75" />
      </g>
      <circle cx="60" cy="60" r="3.4" fill={GOLD} />
    </svg>
  );
}

function TreeOfLife() {
  const branches = [
    "M60 64 Q40 50 28 30", "M60 64 Q80 50 92 30", "M60 56 Q50 36 52 16",
    "M60 56 Q70 36 68 16", "M60 70 Q34 64 18 52", "M60 70 Q86 64 102 52",
  ];
  const roots = ["M60 96 Q44 104 26 112", "M60 96 Q76 104 94 112", "M60 98 Q56 108 50 118", "M60 98 Q64 108 70 118"];
  return (
    <div className="relative h-full w-full">
      <div aria-hidden="true" className="corner-radiate absolute inset-[-12%] rounded-full" />
      <svg viewBox="0 0 120 124" className="relative h-full w-full">
        <circle cx="60" cy="62" r="58" fill="none" stroke={GOLD} strokeWidth="1.2" opacity="0.7" />
        <g fill="none" stroke={GOLD} strokeWidth="1.4" strokeLinecap="round">
          <path d="M60 98 V56" strokeWidth="3" />
          {branches.map((d) => (
            <path key={d} d={d} />
          ))}
          {roots.map((d) => (
            <path key={d} d={d} opacity="0.75" />
          ))}
        </g>
        {[[28, 30], [92, 30], [52, 16], [68, 16], [18, 52], [102, 52]].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="2.6"
            fill="#f6e2a4"
            className="corner-twinkle"
            style={{ animationDelay: `${i * 0.35}s` }}
          />
        ))}
      </svg>
    </div>
  );
}

function RuneRow({ vertical = false }: { vertical?: boolean }) {
  const names = ["raidho", "kenaz", "gebo", "dagaz", "perthro", "ansuz"] as const;
  return (
    <div className={`flex h-full w-full items-center justify-around ${vertical ? "flex-col" : ""}`}>
      {names.map((name, i) => (
        <span key={name} className="corner-rune" style={{ animationDelay: `${i * 0.45}s` }}>
          <Rune name={name} className="h-[1.6rem] w-[1rem] text-[#f6e2a4]" strokeWidth={1.8} />
        </span>
      ))}
    </div>
  );
}

function Bat({ className, style }: { className: string; style?: React.CSSProperties }) {
  return (
    <div className={`corner-bat-path absolute ${className}`} style={style}>
      <div className="corner-bat-bob">
        <svg viewBox="0 0 64 28" className="h-full w-full">
          <g fill="#07060a" stroke="rgb(217 180 90 / 0.35)" strokeWidth="0.6">
            <g className="corner-wing" style={{ transformOrigin: "32px 14px" }}>
              <path d="M32 14 Q22 2 4 6 Q10 10 8 16 Q14 12 18 18 Q22 12 26 18 Q28 14 32 16 Z" />
              <path d="M32 14 Q42 2 60 6 Q54 10 56 16 Q50 12 46 18 Q42 12 38 18 Q36 14 32 16 Z" />
            </g>
            <ellipse cx="32" cy="15" rx="3.2" ry="4.4" />
            <path d="M30 11 L29.4 8 L31 10.4 M34 11 L34.6 8 L33 10.4" />
          </g>
        </svg>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * LAYOUTS PER CHAPTER
 *
 * `desk` pieces sit outside the spread (negative offsets onto the desk);
 * `phone` pieces are small and tucked into the page corners.
 * ------------------------------------------------------------------------ */

function Piece({
  className,
  children,
  delay = 0,
}: {
  className: string;
  children: ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      className={`absolute ${className}`}
      initial={{ opacity: 0, y: 14, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.94 }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function About({ spread }: { spread: boolean }) {
  return spread ? (
    <>
      <Piece className="bottom-[-4%] left-[-9%] h-[22%] w-[9%]">
        <Inkwell />
      </Piece>
      <Piece className="bottom-[4%] left-[-6.5%] h-[34%] w-[5%] -rotate-[16deg]" delay={0.15}>
        <Quill />
      </Piece>
      {/* Right side sits below the thumb-index tabs. */}
      <Piece className="right-[-8%] bottom-[6%] h-[34%] w-[5%] rotate-[14deg]" delay={0.3}>
        <Quill flip />
      </Piece>
    </>
  ) : (
    <Piece className="top-[5.5%] left-[4%] h-[9%] w-[9%] opacity-80">
      <Inkwell />
    </Piece>
  );
}

function Adventure({ spread }: { spread: boolean }) {
  return spread ? (
    <>
      <Piece className="bottom-[-5%] left-[-12%] h-[16%] w-[16%] -rotate-[8deg]">
        <RolledMap />
      </Piece>
      <Piece className="right-[-10%] bottom-[4%] h-[18%] w-[11%]" delay={0.25}>
        <Magnifier />
      </Piece>
    </>
  ) : (
    <Piece className="top-[5%] left-[3%] h-[8%] w-[12%] opacity-80">
      <RolledMap />
    </Piece>
  );
}

function Art({ spread }: { spread: boolean }) {
  return spread ? (
    <>
      <Piece className="corner-materialize bottom-[-2%] left-[-9%] h-[30%] w-[9%]">
        <Bust />
      </Piece>
      <Piece className="corner-materialize right-[-8.5%] bottom-[-2%] h-[28%] w-[7.5%]" delay={0.3}>
        <Relic />
      </Piece>
    </>
  ) : (
    <Piece className="corner-materialize top-[5%] left-[4%] h-[9%] w-[7%] opacity-80">
      <Relic />
    </Piece>
  );
}

function Tech({ spread }: { spread: boolean }) {
  return spread ? (
    <>
      <Piece className="top-[-3%] left-[-10%] h-[20%] w-[12%]">
        <Compass />
      </Piece>
      <Piece className="right-[-13%] bottom-[8%] h-[24%] w-[14%]" delay={0.2}>
        <TreeOfLife />
      </Piece>
      <Piece className="top-[26%] left-[-5.5%] h-[44%] w-[3%]" delay={0.4}>
        <RuneRow vertical />
      </Piece>
      {/* Along the top edge, right of centre — clear of the first-visit hint. */}
      <Piece className="top-[-6%] right-[1%] h-[4%] w-[28%]" delay={0.5}>
        <RuneRow />
      </Piece>
    </>
  ) : (
    <Piece className="top-[5%] left-[4%] h-[8%] w-[13%] opacity-85">
      <TreeOfLife />
    </Piece>
  );
}

function Fortune({ spread }: { spread: boolean }) {
  return (
    <>
      {/* Fog drifting low across the desk and the foot of the pages. */}
      <motion.div
        className="pointer-events-none absolute inset-x-[-10%] bottom-[-8%] h-[40%]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 1.4 }}
      >
        <div className="corner-fog corner-fog-a absolute bottom-0 left-[-10%] h-full w-[70%]" />
        <div className="corner-fog corner-fog-b absolute bottom-[-10%] left-[30%] h-[90%] w-[80%]" />
        <div className="corner-fog corner-fog-c absolute bottom-[5%] left-[5%] h-[70%] w-[60%]" />
      </motion.div>
      {/* Bats crossing the spread. */}
      <motion.div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.8 }}
      >
        <Bat className={spread ? "top-[6%] h-[4.5%] w-[5%]" : "top-[12%] h-[3%] w-[11%]"} style={{ animationDuration: "11s" }} />
        <Bat className={spread ? "top-[16%] h-[3.4%] w-[3.8%]" : "top-[22%] h-[2.4%] w-[8%]"} style={{ animationDuration: "14s", animationDelay: "3.5s" }} />
        <Bat className={spread ? "top-[2%] h-[2.8%] w-[3.2%]" : "top-[6%] h-[2%] w-[7%]"} style={{ animationDuration: "17s", animationDelay: "7s" }} />
      </motion.div>
    </>
  );
}

export default function ChapterCorners({
  chapter,
  spread,
}: {
  chapter: ChapterId | null;
  spread: boolean;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[35]">
      <AnimatePresence mode="wait">
        {chapter ? (
          <motion.div
            key={chapter}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            {chapter === "about" ? <About spread={spread} /> : null}
            {chapter === "adventure" ? <Adventure spread={spread} /> : null}
            {chapter === "art" ? <Art spread={spread} /> : null}
            {chapter === "tech" ? <Tech spread={spread} /> : null}
            {chapter === "fortune" ? <Fortune spread={spread} /> : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
