"use client";

/**
 * ============================================================================
 *  BOOKMARK — the silk ribbon that changes the book's language
 * ============================================================================
 *
 *  A woven crimson ribbon, sewn in at the head of the spine, lies over the
 *  top of the page and hangs a little way down it, swallow-tailed, with gold
 *  thread bound near its end. Embroidered on it is the first letter of the
 *  OTHER language (က for Myanmar, A for English): tug the ribbon and the
 *  page you are on changes its ink to that language — no turn, no jump.
 *
 *  It is a real <button> (label and tooltip name the language it switches
 *  to), marked data-no-turn so a tap on it never turns the page. Its tug is
 *  a transform on the compositor; the language change itself cross-fades
 *  (switchLang). It is positioned absolutely on the book, so it never moves
 *  the page's layout.
 * ============================================================================
 */

import { useRef, type PointerEvent as ReactPointerEvent } from "react";

import { switchLang, useDict, useLang } from "@/i18n/language";

export default function Bookmark({ spread }: { spread: boolean }) {
  const t = useDict();
  const lang = useLang();
  const ribbon = useRef<HTMLSpanElement>(null);
  const next = lang === "en" ? "my" : "en";

  const onClick = () => {
    /* A tug: pulled down, a little spring back, settled. */
    ribbon.current?.animate(
      [
        { transform: "translateY(0)" },
        { transform: "translateY(8px)", offset: 0.35 },
        { transform: "translateY(-2px)", offset: 0.72 },
        { transform: "translateY(0)" },
      ],
      { duration: 560, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" },
    );
    switchLang(next);
  };

  return (
    <button
      type="button"
      data-no-turn
      onClick={onClick}
      /* A press on the ribbon must not start dragging the page under it. */
      onPointerDown={(e: ReactPointerEvent) => e.stopPropagation()}
      aria-label={t.ui.bookmark}
      title={t.ui.bookmark}
      className={`bookmark pointer-events-auto absolute z-[45] ${spread ? "bookmark-spread" : "bookmark-single"}`}
    >
      <span ref={ribbon} className="bookmark-ribbon">
        <span className="bookmark-silk">
          <span lang={next} className={`bookmark-glyph ${next === "my" ? "font-myanmar" : "font-epic"}`}>
            {t.ui.bookmarkGlyph}
          </span>
          <span aria-hidden="true" className="bookmark-tip" />
        </span>
      </span>
    </button>
  );
}
