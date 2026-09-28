"use client";

/**
 * ============================================================================
 *  LANGUAGE — src/i18n/language.tsx
 * ============================================================================
 *
 *  The reader's language, remembered in localStorage and mirrored onto
 *  <html data-lang lang>. An inline script in layout.tsx (i18n/script.ts) sets
 *  that attribute before first paint, so:
 *
 *    • the server always renders English (pages stay static),
 *    • the client reads the attribute on hydration and switches at once,
 *    • and while it does, CSS hides the book for a Myanmar reader
 *      (html[data-lang="my"]:not([data-lang-ready])) — no flash of English.
 *
 *  Read it with useDict() / useLang(); change it with setLang().
 * ============================================================================
 */

import { useEffect, useSyncExternalStore } from "react";

import { en } from "@/i18n/en";
import { my } from "@/i18n/my";
import { LANGS, type Dictionary, type Lang } from "@/i18n/types";

/** Keep in sync with LANG_SCRIPT in src/i18n/script.ts. */
export const LANG_STORAGE_KEY = "mtn:lang";

const DICTIONARIES: Record<Lang, Dictionary> = { en, my };

const listeners = new Set<() => void>();

function read(): Lang {
  const value = document.documentElement.dataset.lang;
  return LANGS.includes(value as Lang) ? (value as Lang) : "en";
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export function setLang(lang: Lang) {
  const root = document.documentElement;
  root.dataset.lang = lang;
  root.lang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* Private mode: the choice lasts for this page view only. */
  }
  listeners.forEach((fn) => fn());
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => "en");
}

export function useDict(): Dictionary {
  return DICTIONARIES[useLang()];
}

/**
 * Mounted once by the book. Marks <html data-lang-ready> only after a render
 * in the reader's language has committed, which is what lifts the CSS veil.
 */
export function useLangReady() {
  const lang = useLang();
  useEffect(() => {
    if (lang === read()) document.documentElement.dataset.langReady = "1";
  }, [lang]);
}
