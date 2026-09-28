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
 *  This layer adds only what WebGL cannot: a caption, and the same three
 *  actions as real links and buttons — for keyboards and screen readers,
 *  visible when focused. It ignores the pointer everywhere else, so taps
 *  reach the objects on the desk.
 * ============================================================================
 */

import { DEVELOPER_PORTAL } from "@/config/navigation";
import { useDict } from "@/i18n/language";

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
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] flex flex-col items-center justify-between px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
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
