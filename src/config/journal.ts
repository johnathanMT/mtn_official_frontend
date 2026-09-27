/**
 * ============================================================================
 *  THE DISCOVERER'S JOURNAL  —  src/config/journal.ts
 * ============================================================================
 *
 *  Your story, in one file. The About page reads everything from here.
 *
 *  HOW TO WRITE IN IT
 *  ------------------
 *   - Each FOLIO is a page of the journal. Write your story into `body`, one
 *     string per paragraph.
 *   - `prompt` is a note to YOU. It is never shown on the site.
 *   - While `body` is empty, the page renders as a sealed leaf — "this page
 *     is still being inked" — which reads as part of the world, not as a
 *     missing section. Fill it in and the seal is gone.
 *   - MILESTONES are the waymarks on the road. Leave `year` as "" and it
 *     shows as unrecorded.
 *   - ARTIFACTS are the four chapters of the site, recast as relics. Their
 *     links and blurbs come from navigation.ts; only the relic names live
 *     here.
 * ============================================================================
 */

import type { RuneName } from "@/components/mystic/Rune";
import type { ChapterId } from "@/config/navigation";

/* ---------------------------------------------------------------------------
 * THE INSCRIPTION ON THE FIRST PAGE
 *
 * Original verse, in the key of an old board-game riddle: four lines, one per
 * chapter — the shore (Art), the sky (Fortune), the roads of light (Tech),
 * and the map (Adventure). Rewrite it freely.
 * ------------------------------------------------------------------------ */

export const INSCRIPTION = [
  "Who walks the shore where the dry wood stands,",
  "and reads the sky in the lines of the hands,",
  "who lays new roads in a language of light —",
  "turn the page, traveller. The map is inside.",
] as const;

/* ---------------------------------------------------------------------------
 * FOLIOS — the pages of the journal
 * ------------------------------------------------------------------------ */

export interface Folio {
  /** Roman numeral, set in the margin like a manuscript's folio number. */
  numeral: string;
  title: string;
  /** Margin note: a place, a season, a year. */
  place: string;
  era: string;
  /** Your words. One string per paragraph. Empty → a sealed page. */
  body: readonly string[];
  /** A note to yourself about what belongs here. NEVER rendered. */
  prompt: string;
}

export const FOLIOS: readonly Folio[] = [
  {
    numeral: "I",
    title: "The First Map",
    place: "Where it began",
    era: "The early years",
    body: [],
    prompt:
      "Where you were born and raised. The first horizon you wanted to see past. Who first showed you a map, a machine, or the sky.",
  },
  {
    numeral: "II",
    title: "The Road of Engineering",
    place: "The workshop",
    era: "Apprenticeship",
    body: [],
    prompt:
      "How code found you. The first thing you built that worked. The craft you still practise — see the Tech chapter.",
  },
  {
    numeral: "III",
    title: "Distant Shores",
    place: "Kyoto · Osaka · Nepal",
    era: "The crossings",
    body: [],
    prompt:
      "The journeys in these photographs — the Hozugawa rapids, Osaka, Ikoma, the Nepali scrapbook. What leaving home taught you.",
  },
  {
    numeral: "IV",
    title: "Reading the Sky",
    place: "Under the stars",
    era: "The quiet art",
    body: [],
    prompt:
      "How astrology and the runic tarot entered your life. What you read in the sky, and what you do not claim to read.",
  },
  {
    numeral: "V",
    title: "The Unwritten Page",
    place: "Ahead",
    era: "Not yet",
    body: [],
    prompt: "Where the road goes next. This one may stay sealed on purpose.",
  },
];

/* ---------------------------------------------------------------------------
 * MILESTONES — waymarks on the road
 * ------------------------------------------------------------------------ */

export interface Milestone {
  /** "2019", "Spring 2022" … or "" for unrecorded. */
  year: string;
  title: string;
  /** One sentence. Optional. */
  note: string;
}

export const MILESTONES: readonly Milestone[] = [
  { year: "", title: "Set out", note: "" },
  { year: "", title: "First thing built", note: "" },
  { year: "", title: "Crossed the water", note: "" },
  { year: "", title: "The road ahead", note: "" },
];

/* ---------------------------------------------------------------------------
 * ARTIFACTS — the chapters, recast as relics recovered along the way
 * ------------------------------------------------------------------------ */

export const ARTIFACTS: Record<
  Exclude<ChapterId, "about">,
  { relic: string; rune: RuneName; runeName: string }
> = {
  adventure: { relic: "The Compass", rune: "raidho", runeName: "Raidho · the journey" },
  art: { relic: "The Lantern", rune: "kenaz", runeName: "Kenaz · the torch" },
  tech: { relic: "The Loom", rune: "dagaz", runeName: "Dagaz · the daybreak" },
  fortune: { relic: "The Astrolabe", rune: "perthro", runeName: "Perthro · the lot of fate" },
};
