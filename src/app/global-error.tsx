"use client";

/**
 * Last-resort boundary for errors thrown in the root layout itself (navbar,
 * cursor, fonts). It replaces <html>, so it cannot rely on globals.css.
 */

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app/global-error]", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1.25rem",
          background: "#020c11",
          color: "#f2f2f2",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: "0 1.5rem",
        }}
      >
        <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 500 }}>
          Something went wrong.
        </h1>
        {error.digest ? (
          <p style={{ opacity: 0.5, fontSize: 12 }}>ref {error.digest}</p>
        ) : null}
        <button
          type="button"
          onClick={reset}
          style={{
            background: "#5e0b15",
            color: "#f2f2f2",
            border: 0,
            borderRadius: 9999,
            padding: "0.875rem 2rem",
            fontSize: 15,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
