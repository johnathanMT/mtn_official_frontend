/**
 * ============================================================================
 *  ENGLISH — src/i18n/en.ts
 * ============================================================================
 *
 *  Every word the spellbook prints, in English. This file defines the shape
 *  every other language must match (see types.ts). Images, links and other
 *  non-text data live in src/config/bookContent.ts and mediaControl.ts.
 *
 *  {placeholders} are filled by fmt() from types.ts.
 * ============================================================================
 */

export const en = {
  langName: "English",

  ui: {
    language: "Language",
    contents: "Contents",
    prev: "Previous page",
    next: "Next page",
    hint: "Swipe · scroll · or tap the edge to turn",
    page: "Page {n}",
    pageOf: "Page {n} of {total}",
    chapter: "Chapter",
    closeHint: "Turn once more to close the book",
    opensNewTab: "(opens in a new tab)",
    playVideo: "Play video",
    enlarge: "Lift the image from the page",
    lamps: "Lamps",
    lampLeft: "Left lamp — wick",
    lampRight: "Right lamp — wick",
    /* The ribbon bookmark names the language it switches TO. */
    bookmark: "Read in Myanmar — မြန်မာ",
    bookmarkGlyph: "က",
  },

  intro: {
    dialog: "A Mysterious Odyssey of Myo Thant — a closed book",
    titleLines: ["A MYSTERIOUS ODYSSEY", "of Myo Thant"],
    open: "Open the book and enter",
    touchSeal: "Touch the seal to open the book",
    skip: "Enter without opening",
    firstPage: "Here begins the journey.",
    firstFolio: "Folio I",
  },

  closed: {
    finis: "Finis",
    backCover: "The back cover of A Mysterious Odyssey of Myo Thant",
    readAgain: "Read the book again",
    lastPage: "Back to the last page",
    portal: "Enter the Developer Website",
    portalSub: "myothant.dev · opens in a new tab",
    gateHint: "Touch the stone gate to pass through · the scraps of paper to read on",
    summoning: "Summoning the gate…",
  },

  chapters: {
    about: {
      label: "About the Author",
      numeral: "I",
      blurb:
        "The person behind the chapters — engineering, image, and the long road between them.",
      relic: "The Journal",
    },
    adventure: {
      label: "Adventure",
      numeral: "II",
      blurb: "Expeditions, altitude and the road between places.",
      relic: "The Compass",
    },
    art: {
      label: "Art",
      numeral: "III",
      blurb: "Photography, composition and the things worth framing.",
      relic: "The Lantern",
    },
    tech: {
      label: "Tech",
      numeral: "IV",
      blurb: "Systems, software and the craft of building them.",
      relic: "The Loom",
    },
    fortune: {
      label: "Fortune",
      numeral: "V",
      blurb: "Astrology, timing and reading what the sky is doing.",
      relic: "The Astrolabe",
    },
  },

  title: {
    eyebrow: "Liber Primus",
    line: "Being a chronicle of roads, images, systems and stars — set down in five chapters and an index.",
    turnHint: "Turn the page · swipe · scroll",
  },

  frontispiece: {
    head: "Frontispiece",
    kicker: "A Journey of Discovery",
    name: ["Myo Thant", "Naing"],
  },

  contents: {
    eyebrow: "Index Capitulorum",
    correspondence: "Correspondence & Index",
  },

  manifesto: {
    head: "Manifesto",
    eyebrow: "The Creed",
    lineA: "Don’t Be Institutionalized",
    lineB: "Be the Architect of Your Environment.",
    practices: [
      "Creative Web Development",
      "Next.js & React Three Fiber",
      "AI Engineering & Agentic AI Systems",
      "Interactive 3D Experiences",
    ],
  },

  about: {
    name: "Myo Thant Naing",
    role: "Software Engineer & Astrologer",
    inscriptionEyebrow: "The Inscription",
    inscription: [
      "Who walks the shore where the dry wood stands,",
      "and reads the sky in the lines of the hands,",
      "who lays new roads in a language of light —",
      "turn the page, traveller. The map is inside.",
    ],
    inscriptionNote: "Found in the margin of the first folio",
    foliosEyebrow: "The Folios",
    sealed: "sealed",
    /* Your story. One string per paragraph in `body`; empty → sealed. Keep
       my.ts in step when you write one. What belongs in each:
         I    Where you were born and raised. The first horizon you wanted to
              see past. Who first showed you a map, a machine, or the sky.
         II   How code found you. The first thing you built that worked. The
              craft you still practise — see the Tech chapter.
         III  The journeys in these photographs — the Hozugawa rapids, Osaka,
              Ikoma, the Nepali scrapbook. What leaving home taught you.
         IV   How astrology and the runic tarot entered your life. What you
              read in the sky, and what you do not claim to read.
         V    Where the road goes next. This one may stay sealed on purpose. */
    folios: [
      { numeral: "I", title: "The First Map", place: "Where it began", era: "The early years", body: [] },
      { numeral: "II", title: "The Road of Engineering", place: "The workshop", era: "Apprenticeship", body: [] },
      { numeral: "III", title: "Distant Shores", place: "Kyoto · Osaka · Nepal", era: "The crossings", body: [] },
      { numeral: "IV", title: "Reading the Sky", place: "Under the stars", era: "The quiet art", body: [] },
      { numeral: "V", title: "The Unwritten Page", place: "Ahead", era: "Not yet", body: [] },
    ] as { numeral: string; title: string; place: string; era: string; body: string[] }[],
  },

  adventure: {
    pillarsEyebrow: "Places",
    pillarsHeading: "Six frames, one road",
    /** Keyed by MEDIA.pillars[].id. */
    pillars: {
      "p-01": { title: "Wat Arun", subtitle: "The Upward Gaze" },
      "p-02": { title: "Jinja Shrine", subtitle: "Traditional Gate" },
      "p-03": { title: "Kyoto", subtitle: "Serene Waters" },
      "p-04": { title: "Serene Forest", subtitle: "Into the Wild" },
      "p-05": { title: "Tarot Circle", subtitle: "Reading the Signs" },
      "p-06": { title: "The Desk", subtitle: "Where It Is Built" },
    },
    hozugawa: {
      eyebrow: "Kyoto · Hozugawa",
      heading: "Sixteen kilometres, no steering",
      quote:
        "“The boatmen have poled this gorge for four hundred years. You sit low — low enough to put a hand in the water — and the walls close overhead until all that is left is the knock of the pole against stone and the river deciding where you go next.”",
      attribution: "Hozugawa River Boat Ride",
    },
    rapids: {
      eyebrow: "The rapids",
      body: "Navigating the rapid currents of the Hozugawa River is incredibly thrilling, as the boat surges with momentum, threading through narrow gaps between jagged rocks by the narrowest of margins.",
    },
    instagram: {
      eyebrow: "From the Instagram diary",
      heading: "The ridge, then the city",
      body: "Mount Ikoma is a quiet reset — cedar, wind, and the Nara basin opening wide below. Osaka is close enough to fall into the same evening, loud and familiar after the mountain’s hush.",
      captions: ["Mount Ikoma · Nara", "Osaka evenings"],
      follow: "Follow the diary on Instagram",
    },
    nepal: {
      eyebrow: "Kathmandu table",
      heading: "Spice, then steam",
      body: "Another kitchen, another register of heat. Cumin, timur, ginger — momo folded at the edge of the table, dal that lingers, the slow comfort of spices that feel both new and already known.",
    },
  },

  art: {
    collage: [
      { eyebrow: "Plates I–IV", heading: "Torn from the road" },
      { eyebrow: "Plates V–VIII", heading: "Light, kept" },
    ],
    proverbsEyebrow: "Burmese Proverbs",
  },

  tech: {
    eyebrow: "The Engineering Frontier",
    heading: "The Architecture Behind the Art.",
    body: "Step into the engineering frontier — the developer portfolio, AI engineering projects, and system architectures live in their own workshop.",
    cta: "Enter the Developer Portal",
  },

  fortune: {
    philosophy: {
      label: "The Architecture of Fate",
      heading: "Decoding the Patterns of Destiny",
      body: "For centuries, humanity has looked to the skies to understand the intricate patterns of our existence. The calculation of destiny has evolved from ancient celestial observations to modern analytical methods, yet the core truth remains unchanged. Fortune is not merely a game of chance; it is a profound alignment of time, space, and choices.",
    },
    tarot: {
      eyebrow: "Fortune · Calculation",
      heading: "Symbols, then systems",
      body: "The cards are an old language — archetypes laid in a line. I read them the way I read a model: pattern first, then the numbers underneath. Ancient symbolic wisdom on one side of the table, modern analytical calculation on the other.",
      spreadLine: "A Mirror to the Subconscious.",
      spreadSub: "Where ancient symbolic art meets modern interpretation.",
    },
    vedin: {
      label: "The Lunar Perspective",
      heading: "Charting the Inner Cosmos",
      body: "While the Sun dictates our outward expression, the Moon governs the hidden tides of our subconscious. Calculating your destiny from the Moon Ascendant — Chandra Lagna — reveals the emotional and psychological blueprint of your life: your innate desires, your resilience, and the natural flow of your fortune.",
      cta: "Read Your Stars on Vedin",
    },
    verseEyebrow: "The Sacred Verse",
  },

  correspondence: {
    head: "Correspondence",
    eyebrow: "Correspondence",
    heading: ["Write to", "me"],
    waystones: "Waystones",
    /** Keyed by SOCIAL_LINKS[].id. */
    runeNames: {
      github: "Gebo · the gift",
      linkedin: "Laguz · the current",
      instagram: "Isa · the still frame",
    },
  },

  colophon: {
    head: "Colophon",
    brandLine: "Exploring the intersections of technology, art, and destiny.",
    index: "Index",
    connect: "Connect",
    restart: "Return to the first page",
    rights: "All rights reserved.",
    /** Printed in Myanmar in both editions — the book's own last word. */
    endTitle: "ပြီးပါပြီ",
    endSub: "The End",
  },
} as const;
