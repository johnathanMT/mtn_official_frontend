/**
 * ============================================================================
 *  BOOK CONTENT  —  src/config/bookContent.ts
 * ============================================================================
 *
 *  Every word printed in the spellbook that is not already owned by another
 *  config file (journal.ts for the About chapter, proverbs.ts for the
 *  proverbs, navigation.ts for links). Moved here verbatim from the old
 *  scrolling sections so the copy survives the move to pages.
 *
 *  Page layouts live in src/components/book/pages.tsx; images resolve through
 *  src/config/mediaControl.ts. Nothing here is a URL except external links.
 * ============================================================================
 */

export const BOOK_TITLE = "A Mastery Journey of Myo Thant";

export const TITLE_PAGE = {
  heading: "A Mastery Journey",
  sub: "of Myo Thant",
  line: "Being a chronicle of roads, images, systems and stars — set down in four chapters and an index.",
} as const;

export const FRONTISPIECE = {
  kicker: "A Journey of Discovery",
  name: ["Myo Thant", "Naing"],
} as const;

export const MANIFESTO = {
  lineA: "Don’t Be Institutionalized",
  lineB: "Be the Architect of Your Environment.",
  practices: [
    "Creative Web Development",
    "Next.js & React Three Fiber",
    "AI Engineering & Agentic AI Systems",
    "Interactive 3D Experiences",
  ],
} as const;

/* ---------------------------------------------------------------- ADVENTURE */

export const PILLARS_PAGE = {
  eyebrow: "Places",
  heading: "Six frames, one road",
} as const;

export const HOZUGAWA = {
  eyebrow: "Kyoto · Hozugawa",
  heading: "Sixteen kilometres, no steering",
  quote:
    "“The boatmen have poled this gorge for four hundred years. You sit low — low enough to put a hand in the water — and the walls close overhead until all that is left is the knock of the pole against stone and the river deciding where you go next.”",
  attribution: "Hozugawa River Boat Ride",
} as const;

export const RAPIDS = {
  eyebrow: "The rapids",
  lines: [
    "Navigating the rapid currents of the Hozugawa River is incredibly thrilling,",
    "as the boat surges with momentum, threading through narrow gaps",
    "between jagged rocks by the narrowest of margins.",
  ],
} as const;

export const IKOMA = {
  eyebrow: "Nara · Osaka",
  heading: "The ridge, then the city",
  body: "Mount Ikoma is a quiet reset — cedar, wind, and the Nara basin opening wide below. Osaka is close enough to fall into the same evening: takoyaki still steaming, a counter of kushikatsu, the city loud and familiar after the mountain’s hush.",
} as const;

export const NEPAL = {
  eyebrow: "Kathmandu table",
  heading: "Spice, then steam",
  body: "Another kitchen, another register of heat. Cumin, timur, ginger — momo folded at the edge of the table, dal that lingers, the slow comfort of spices that feel both new and already known.",
} as const;

/* ---------------------------------------------------------------------- ART */

export const COLLAGE_PAGES = [
  { eyebrow: "Plates I–IV", heading: "Torn from the road" },
  { eyebrow: "Plates V–VIII", heading: "Light, kept" },
] as const;

export const PROVERBS_PAGE = {
  eyebrow: "စကားပုံ · Burmese Proverbs",
  /** Gold centrepieces, then the supporting cast — from the old word cloud. */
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

/* --------------------------------------------------------------------- TECH */

export const TECH_PAGE = {
  eyebrow: "The Engineering Frontier",
  heading: "The Architecture Behind the Art.",
  body: "Step into the engineering frontier — the developer portfolio, AI engineering projects, and system architectures live in their own workshop.",
  cta: "Enter the Developer Portal",
} as const;

/* ------------------------------------------------------------------ FORTUNE */

export const FORTUNE_TITLE = {
  my: "ကံကြမ္မာ",
  blurbMy:
    "နက္ခတ်ဗေဒင်၊ အချိန်ကာလနှင့် ကောင်းကင်ယံ၏ လှုပ်ရှားမှုများကို ဖတ်ရှုခြင်း။",
} as const;

export const PHILOSOPHY = {
  image: {
    src: "v1787476982/IMG_20220207_134626_Original_ixjejo.jpg",
    alt: "A figure on horseback among astrological symbols",
  },
  label: { en: "The Architecture of Fate", my: "ကံကြမ္မာ၏ တည်ဆောက်ပုံ" },
  heading: {
    en: "Decoding the Patterns of Destiny",
    my: "ကံကြမ္မာ၏ ပုံစံများကို ဖော်ထုတ်ခြင်း",
  },
  body: {
    en: "For centuries, humanity has looked to the skies to understand the intricate patterns of our existence. The calculation of destiny has evolved from ancient celestial observations to modern analytical methods, yet the core truth remains unchanged. Fortune is not merely a game of chance; it is a profound alignment of time, space, and choices.",
    my: "ရာစုနှစ်ပေါင်းများစွာကတည်းက လူသားတို့သည် မိမိတို့တည်ရှိမှု၏ ရှုပ်ထွေးနက်နဲသော ပုံစံများကို နားလည်သိမြင်ရန် ကောင်းကင်ယံကို မော်ကြည့်ခဲ့ကြသည်။ ကံကြမ္မာကို တွက်ချက်ခြင်းသည် ရှေးဟောင်းကောင်းကင်စောင့်ကြည့်လေ့လာမှုများမှသည် ခေတ်သစ်ခွဲခြမ်းစိတ်ဖြာနည်းစနစ်များအထိ ပြောင်းလဲတိုးတက်လာခဲ့သော်လည်း အနှစ်သာရအမှန်တရားမှာမူ မပြောင်းလဲဘဲ တည်ရှိနေဆဲဖြစ်သည်။ ကံကြမ္မာဆိုသည်မှာ ကံစမ်းခြင်းသက်သက် မဟုတ်ပေ။ ၎င်းသည် အချိန်၊ အာကာသနှင့် ရွေးချယ်ဆုံးဖြတ်မှုတို့၏ နက်နဲသိမ်မွေ့သော ညီညွတ်ဆက်စပ်မှုတစ်ရပ် ဖြစ်သည်။",
  },
} as const;

export const TAROT = {
  eyebrow: "Fortune · Calculation",
  heading: "Symbols, then systems",
  body: "The cards are an old language — archetypes laid in a line. I read them the way I read a model: pattern first, then the numbers underneath. Ancient symbolic wisdom on one side of the table, modern analytical calculation on the other.",
  spreadLine: "A Mirror to the Subconscious.",
  spreadSub: "Where ancient symbolic art meets modern interpretation.",
} as const;

/** The Vedin project — Moon Ascendant astrology, vedin.myothant.dev. */
export const VEDIN = {
  showcase: {
    src: "v1787493176/Screenshot_2026-08-23_at_22.49.31_xdibr1.png",
    alt: "The Vedin astrology application, showing a Moon Ascendant chart",
  },
  label: { en: "The Lunar Perspective", my: "စန်းလဂ် ရှုထောင့်" },
  heading: {
    en: "Charting the Inner Cosmos",
    my: "အတွင်းစိတ်ကမ္ဘာကို ပုံဖော်ခြင်း",
  },
  body: {
    en: "While the Sun dictates our outward expression, the Moon governs the hidden tides of our subconscious. Calculating your destiny from the Moon Ascendant — Chandra Lagna — reveals the emotional and psychological blueprint of your life: your innate desires, your resilience, and the natural flow of your fortune.",
    my: "နေသည် ကျွန်ုပ်တို့၏ ပြင်ပသို့ ထင်ဟပ်ဖော်ပြမှုကို အုပ်စိုးသော်လည်း၊ လကား စိတ်အောက်နက်ရှိုင်းရာ၌ တိတ်ဆိတ်စွာ စီးဆင်းနေသော ခံစားမှုဒီရေများကို အုပ်ချုပ်သည်။ အဆင့်မြင့် နက္ခတ်ဗေဒင်အစဉ်အလာများတွင် သင်၏ကံကြမ္မာကို စန်းလဂ် (Chandra Lagna) မှ တွက်ချက်ခြင်းသည် သင့်ဘဝ၏ စိတ်ခံစားမှုနှင့် စိတ်ပိုင်းဆိုင်ရာ ပုံကြမ်းအစစ်အမှန်ကို ဖော်ထုတ်ပြသပေးသည်။",
  },
  cta: { en: "Read Your Stars on Vedin", my: "Vedin တွင် ကံကြမ္မာကို စစ်ဆေးပါ" },
  href: "https://vedin.myothant.dev",
} as const;

export const SACRED_VERSE = {
  backdrop: { src: "v1787476969/IMG_4574_adpsna.jpg", alt: "" },
  /** As sent — see the history of SacredVerse.tsx for the canonical reading. */
  verse: "ဖုဌဿလောက ဓမ္မေဟိ စိတ္တံယသနကမ္ပတိ အသောကံ ဝရာဇံခေမံ ။",
  lang: "pi-Mymr",
} as const;

/* ------------------------------------------------------------- BACK MATTER */

export const CORRESPONDENCE = {
  eyebrow: "Correspondence",
  heading: "Write to me",
  waystones: "Waystones",
} as const;

export const COLOPHON = {
  brandLine: {
    en: "Exploring the intersections of technology, art, and destiny.",
    my: "နည်းပညာ၊ အနုပညာနှင့် ကံကြမ္မာတို့ ဆုံဆည်းရာ လမ်းဆုံများကို ရှာဖွေလေ့လာခြင်း။",
  },
  index: { en: "Index", my: "မာတိကာ" },
  connect: { en: "Connect", my: "ဆက်သွယ်ရန်" },
  restart: { en: "Return to the first page", my: "ပထမစာမျက်နှာသို့" },
  /** A literal, not new Date(): server and client must agree at midnight. */
  year: 2026,
} as const;
