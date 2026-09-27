"use client";

/**
 * A relic in a dark case. The pointer is a lantern: a pool of light follows
 * it across the stone and uncovers the rune carved into the back of the case
 * — invisible until your light falls on it.
 *
 * The light is two CSS custom properties (--x, --y) written on pointermove
 * and consumed by a radial-gradient mask. No React state, no re-render per
 * move: the browser repaints one layer. On touch — no hover to carry a lamp —
 * the carving is lit dimly and evenly instead.
 */

import Link from "next/link";
import type { PointerEvent } from "react";
import Rune, { type RuneName } from "@/components/mystic/Rune";

export default function ArtifactCard({
  href,
  numeral,
  relic,
  chapter,
  blurb,
  rune,
  runeName,
}: {
  href: string;
  numeral: string;
  relic: string;
  chapter: string;
  blurb: string;
  rune: RuneName;
  runeName: string;
}) {
  const carry = (e: PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
  };

  return (
    <Link
      href={href}
      onPointerMove={carry}
      className="group bg-void relative isolate flex min-h-[26rem] flex-col justify-between overflow-hidden p-8 [--x:50%] [--y:40%] lg:min-h-[30rem]"
    >
      {/* The lantern's light on the stone. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(240px circle at var(--x) var(--y), rgb(240 201 106 / 0.13), transparent 65%)",
        }}
      />

      {/* The carving — only where the light falls (always faintly on touch). */}
      <span
        aria-hidden="true"
        className="text-ember/70 pointer-events-none absolute inset-0 -z-10 flex items-center justify-center opacity-[0.07] transition-opacity duration-700 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
        style={{
          maskImage:
            "radial-gradient(200px circle at var(--x) var(--y), black, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(200px circle at var(--x) var(--y), black, transparent 75%)",
        }}
      >
        <Rune name={rune} className="h-72 w-44" strokeWidth={0.9} />
      </span>

      <span className="flex items-baseline justify-between">
        <span className="font-epic text-ember/80 text-xs tracking-[0.34em]">
          Artifact {numeral}
        </span>
        <Rune
          name={rune}
          className="text-parchment/30 group-hover:text-jade h-8 w-5 transition-[color,filter] duration-700 group-hover:drop-shadow-[0_0_6px_rgb(95_212_176/0.8)]"
        />
      </span>

      <span className="block">
        <span className="font-script text-parchment/50 block text-base italic">
          {runeName}
        </span>
        <span className="font-epic text-parchment group-hover:text-glow-ember mt-3 block text-3xl leading-tight tracking-[0.06em] transition-[text-shadow] duration-700 lg:text-[2.1rem]">
          {relic}
        </span>
        <span className="text-parchment/60 mt-5 block max-w-xs text-sm leading-relaxed">
          {blurb}
        </span>
        <span className="font-epic text-ember mt-8 inline-flex items-center gap-3 text-[0.68rem] tracking-[0.32em] uppercase">
          Enter {chapter}
          <span
            aria-hidden="true"
            className="transition-transform duration-500 group-hover:translate-x-1.5"
          >
            →
          </span>
        </span>
      </span>
    </Link>
  );
}
