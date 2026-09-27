"use client";

/**
 * Client mount for the Art coastline. `ssr: false` is illegal from the Art
 * Server Component, so this file is the boundary — same pattern as NameHero.
 *
 * The scene chunk (three + R3F + drei) and its models are not requested until
 * the section is within a screen of the viewport. Loaded at hydration they
 * compete with the chapter hero's LCP image and add long parse tasks to the
 * main thread exactly when the page is first becoming interactive.
 *
 * The placeholder is the same box as the scene, so nothing shifts (CLS 0).
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const SIZE = "h-[70svh] min-h-[22rem] w-full sm:h-[80svh] lg:h-svh";

const ArtLonelinessScene = dynamic(() => import("./ArtLonelinessScene"), {
  ssr: false,
  loading: () => <div className={`${SIZE} bg-[#05070f]`} aria-hidden="true" />,
});

export default function ArtLonelinessMount() {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      aria-label="A desert meeting a calm sea — a solitary figure at the trees"
      className="relative bg-[#05070f]"
    >
      {near ? (
        <ArtLonelinessScene className={SIZE} />
      ) : (
        <div className={SIZE} aria-hidden="true" />
      )}
    </section>
  );
}
