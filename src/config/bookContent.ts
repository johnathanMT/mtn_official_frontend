/**
 * ============================================================================
 *  BOOK CONTENT  —  src/config/bookContent.ts
 * ============================================================================
 *
 *  The spellbook's NON-TEXT data: images, reels, links and runes. Every word
 *  printed in the book lives in the dictionaries (src/i18n/en.ts, my.ts) so
 *  that each language has exactly one place to edit.
 *
 *  Image sources follow the Media Control Room rules (mediaControl.ts):
 *  a Cloudinary public ID, a local "/…" path, or an absolute URL.
 * ============================================================================
 */

import type { RuneName } from "@/components/mystic/Rune";
import type { ChapterId } from "@/config/navigation";

/** Each chapter's rune — on its title page, the contents and the thumb tabs. */
export const CHAPTER_RUNES: Record<ChapterId, RuneName> = {
  about: "isa",
  adventure: "raidho",
  art: "kenaz",
  tech: "dagaz",
  fortune: "perthro",
};

/** Reels used as chapter-opener stills. */
export const REELS = {
  fuji: "v1787505505/far_Mt.fuji_yl2jj2",
  oniRider: "v1787477082/mask_oni_horseriding_edouud",
} as const;

export const PHILOSOPHY_IMAGE = {
  src: "v1787476982/IMG_20220207_134626_Original_ixjejo.jpg",
  alt: "A figure on horseback among astrological symbols",
} as const;

/** The Vedin project — Moon Ascendant astrology. */
export const VEDIN = {
  showcase: {
    src: "v1787493176/Screenshot_2026-08-23_at_22.49.31_xdibr1.png",
    alt: "The Vedin astrology application, showing a Moon Ascendant chart",
  },
  href: "https://vedin.myothant.dev",
} as const;

export const SACRED_VERSE = {
  backdrop: { src: "v1787476969/IMG_4574_adpsna.jpg", alt: "" },
  /** Pali, as sent. Shown in both languages — it is scripture, not copy. */
  verse: "ဖုဌဿလောက ဓမ္မေဟိ စိတ္တံယသနကမ္ပတိ အသောကံ ဝရာဇံခေမံ ။",
  lang: "pi-Mymr",
} as const;

/** Burmese proverbs — gold centrepieces, then the supporting cast. They are
    printed in Myanmar in both languages. */
export const PROVERBS = {
  centre: ["ကျောပူမှဝမ်းအေး", "လသာတုန်းဗိုင်းငင်"],
  cast: [
    "ကိုယ့်လှေကိုယ်ထိုး ပဲခူးရောက်ရောက်",
    "ဖြစ်ချင်တာဖြစ် မောင်ဘချစ်",
    "ရေစီးတခါ ရေသာတစ်လှည့်",
    "သစ်တစ်ပင်ကောင်း ငှက်တစ်သောင်းနားနိုင်",
    "နေပူတုန်းစပါးလှမ်း",
    "အရိပ်မလာခင် နေပူကစောင့်",
  ],
} as const;

/** A literal, not new Date(): the server and client must agree at midnight. */
export const COPYRIGHT_YEAR = 2026;
