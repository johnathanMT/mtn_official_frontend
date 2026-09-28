"use client";

/**
 * Route-level error boundary. Without it, any uncaught client error replaces
 * the whole site with Next's bare "Application error" screen, and reloading
 * just hits the same error again. This keeps the navbar, says what happened,
 * and offers a retry that re-renders the segment without a full reload.
 */

import { useEffect } from "react";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app/error]", error);
  }, [error]);

  return (
    <main
      id="main"
      className="bg-secondary-950 text-primary flex min-h-svh flex-col items-center justify-center gap-6 px-6 text-center"
    >
      <p className="text-sand text-[0.65rem] font-semibold tracking-[0.22em] uppercase">
        Something went wrong
      </p>
      <h1 className="font-display text-3xl lg:text-4xl">
        This page hit a snag.
      </h1>
      {error.digest ? (
        <p className="text-primary/50 font-mono text-xs">ref {error.digest}</p>
      ) : null}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={reset} className="btn-accent">
          Try again
        </button>
        <Link href="/" className="text-primary/80 hover:text-primary underline">
          Back to home
        </Link>
      </div>
    </main>
  );
}
