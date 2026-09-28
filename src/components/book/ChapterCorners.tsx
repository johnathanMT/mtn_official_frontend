"use client";

/**
 * ============================================================================
 *  CHAPTER CORNERS — what lives ABOVE the pages for a chapter
 * ============================================================================
 *
 *  The chapter props themselves are real scanned objects on the WebGL desk
 *  (DeskScene.tsx). The one thing that has to fly over the book — above the
 *  HTML pages, which sit on top of the desk canvas — is Fortune's bats:
 *  silhouettes against the candlelight, softened as if half-seen in a dim
 *  room. CSS keyframes on transform only ("CHAPTER CORNERS" in globals.css).
 * ============================================================================
 */

import type { CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";

import type { ChapterId } from "@/config/navigation";

function Bat({ className, style }: { className: string; style?: CSSProperties }) {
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

export default function ChapterCorners({
  chapter,
  spread,
}: {
  chapter: ChapterId | null;
  spread: boolean;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[35]">
      <AnimatePresence>
        {chapter === "fortune" ? (
          <motion.div
            key="bats"
            className="corner-bats absolute inset-0 overflow-hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
          >
            <Bat className={spread ? "top-[6%] h-[4.5%] w-[5%]" : "top-[12%] h-[3%] w-[11%]"} style={{ animationDuration: "11s" }} />
            <Bat className={spread ? "top-[16%] h-[3.4%] w-[3.8%]" : "top-[22%] h-[2.4%] w-[8%]"} style={{ animationDuration: "14s", animationDelay: "3.5s" }} />
            <Bat className={spread ? "top-[2%] h-[2.8%] w-[3.2%]" : "top-[6%] h-[2%] w-[7%]"} style={{ animationDuration: "17s", animationDelay: "7s" }} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
