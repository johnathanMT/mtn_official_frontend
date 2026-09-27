"use client";

/**
 * A lantern carried through the site: a warm pool of light around the
 * pointer, trailed by a few embers that chase each other home.
 *
 * - Mouse only, and only without prefers-reduced-motion. Touch has no hover
 *   to light, and a glow chasing your thumb is noise.
 * - The real cursor is never hidden — this is light, not a replacement.
 * - One rAF loop that STOPS once the embers have caught up, so a still mouse
 *   costs zero frames. Transforms only: nothing here touches layout.
 * - mix-blend-mode: screen — warm on dark sections, near-invisible on ivory,
 *   which is exactly where a lantern should and should not show.
 */

import { useEffect, useRef, useSyncExternalStore } from "react";

const QUERY = "(pointer: fine) and (prefers-reduced-motion: no-preference)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** [diameter px, how hard it chases the one ahead (0–1)] — halo, then embers. */
const LIGHTS = [
  [340, 0.16],
  [7, 0.42],
  [5, 0.34],
  [4, 0.28],
  [3, 0.22],
  [2, 0.18],
] as const;

export default function LanternCursor() {
  const enabled = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  const root = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const host = root.current;
    if (!enabled || !host) return;

    const points = LIGHTS.map(() => ({ x: -999, y: -999 }));
    let target = { x: -999, y: -999 };
    let frame = 0;

    const step = () => {
      let moving = false;
      points.forEach((p, i) => {
        /* The halo and the first ember follow the pointer; each later
           ember follows the one in front — that is the trail. */
        const lead = i <= 1 ? target : points[i - 1]!;
        const pull = LIGHTS[i]![1];
        p.x += (lead.x - p.x) * pull;
        p.y += (lead.y - p.y) * pull;
        if (Math.abs(lead.x - p.x) + Math.abs(lead.y - p.y) > 0.4) moving = true;
        const el = nodes.current[i];
        if (el) el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      });
      frame = moving ? requestAnimationFrame(step) : 0;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (points[0]!.x === -999) {
        /* First sighting: appear at the pointer, do not streak in from 0,0. */
        points.forEach((p) => Object.assign(p, { x: e.clientX, y: e.clientY }));
      }
      target = { x: e.clientX, y: e.clientY };
      host.style.opacity = "1";
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onLeave = () => {
      host.style.opacity = "0";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={root}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] opacity-0 mix-blend-screen transition-opacity duration-700"
    >
      {LIGHTS.map(([size], i) => (
        <div
          key={i}
          ref={(el) => {
            nodes.current[i] = el;
          }}
          className="absolute top-0 left-0 rounded-full will-change-transform"
          style={{
            width: size,
            height: size,
            marginLeft: -size / 2,
            marginTop: -size / 2,
            background:
              i === 0
                ? "radial-gradient(circle, rgb(240 201 106 / 0.11) 0%, rgb(201 162 74 / 0.05) 35%, transparent 70%)"
                : `rgb(240 201 106 / ${0.9 - i * 0.14})`,
            boxShadow: i === 0 ? undefined : "0 0 10px 2px rgb(240 201 106 / 0.45)",
          }}
        />
      ))}
    </div>
  );
}
