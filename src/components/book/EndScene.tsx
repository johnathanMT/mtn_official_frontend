"use client";

/**
 * ============================================================================
 *  END SCENE — the words over the closed book
 * ============================================================================
 *
 *  The ending itself is in the WebGL desk (DeskScene): the camera pulls back
 *  to a seated view, the book lies shut, a sandstone archway rises with the
 *  gate to the developer website, and two torn scraps of paper offer to read
 *  again or return to the last page.
 *
 *  This layer adds only what WebGL cannot: a caption, the same three actions
 *  as real links and buttons — for keyboards and screen readers, visible
 *  when focused — and, while the gate is still being summoned out of the
 *  desk (textures, shaders, the rise itself), the Vegvísir turning as a
 *  loading spinner. It ignores the pointer everywhere else, so taps reach
 *  the objects on the desk.
 * ============================================================================
 */

import { useEffect, useState } from "react";

import { usePortalReady } from "@/components/book/portalStore";
import Vegvisir from "@/components/mystic/Vegvisir";
import { DEVELOPER_PORTAL } from "@/config/navigation";
import { useDict } from "@/i18n/language";

/** Without WebGL the gate never rises: stop summoning after this long. */
const SUMMON_GIVE_UP_MS = 9000;

const FOCUSABLE =
  "sr-only focus:not-sr-only focus:rounded-full focus:bg-black/70 focus:px-4 focus:py-2 focus:text-[0.7rem] focus:text-parchment focus:ring-1 focus:ring-ember/60";

export default function EndScene({
  onReadAgain,
  onLastPage,
}: {
  onReadAgain: () => void;
  onLastPage: () => void;
}) {
  const t = useDict();
  const ready = usePortalReady();
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setGaveUp(true), SUMMON_GIVE_UP_MS);
    return () => window.clearTimeout(id);
  }, []);
  const summoning = !ready && !gaveUp;

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] flex flex-col items-center justify-between px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      {/* The gate is being summoned: the Vegvísir turns until it stands. */}
      <div
        role="status"
        aria-live="polite"
        className={`portal-summon absolute inset-x-0 top-[34%] flex -translate-y-1/2 flex-col items-center gap-3 ${summoning ? "" : "is-done"}`}
      >
        <div className="portal-summon-glyph relative h-[clamp(4.5rem,16vmin,7rem)] w-[clamp(4.5rem,16vmin,7rem)]">
          <div className="portal-summon-halo absolute inset-[-35%] rounded-full" />
          <Vegvisir variant="gold" className="portal-summon-spin relative h-full w-full" />
        </div>
        <p className="font-epic text-ember text-glow-ember end-caption text-[0.62rem] tracking-[0.34em] uppercase">
          {summoning ? t.closed.summoning : ""}
        </p>
      </div>
      <p className="font-epic text-ember text-glow-ember end-caption text-[0.7rem] tracking-[0.4em] uppercase">
        {t.closed.finis}
      </p>
      <nav aria-label={t.closed.finis} className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
        <a href={DEVELOPER_PORTAL.href} target="_blank" rel="noopener noreferrer" className={FOCUSABLE}>
          {t.closed.portal} ↗
        </a>
        <button type="button" onClick={onReadAgain} className={FOCUSABLE}>
          {t.closed.readAgain}
        </button>
        <button type="button" onClick={onLastPage} className={FOCUSABLE}>
          {t.closed.lastPage}
        </button>
      </nav>
      <p className="font-script text-parchment/55 end-caption text-center text-[0.8rem] italic">{t.closed.gateHint}</p>
    </div>
  );
}
