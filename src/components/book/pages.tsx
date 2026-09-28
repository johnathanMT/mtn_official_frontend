"use client";

/**
 * ============================================================================
 *  THE PAGES — src/components/book/pages.tsx
 * ============================================================================
 *
 *  The spellbook, in reading order. Each entry is one page; Book.tsx decides
 *  where it sits (left, right, turning) and PageFrame draws its border, head
 *  and folio. A page only describes what is printed on it.
 *
 *  EVERY WORD comes from the dictionary on ctx.t (src/i18n/en.ts, my.ts), so
 *  the whole book changes language at once. Images and links come from
 *  src/config/bookContent.ts and mediaControl.ts.
 *
 *  EVERY PAGE MUST FIT. Pages never scroll. Sizes are in container units
 *  (cqmin etc.) against the page, and anything that can grow — a photograph
 *  — is a `min-h-0 flex-1` box that shrinks first, so type never gets pushed
 *  off the edge.
 * ============================================================================
 */

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

import Rune from "@/components/mystic/Rune";
import { useAutoplayReel } from "@/hooks/useAutoplayReel";
import {
  CHAPTER_RUNES,
  COPYRIGHT_YEAR,
  PHILOSOPHY_IMAGE,
  PROVERBS,
  REELS,
  SACRED_VERSE,
  VEDIN,
} from "@/config/bookContent";
import {
  MEDIA,
  cloudinaryVideoPoster,
  cloudinaryVideoUrl,
  imageProps,
  type ImageAsset,
} from "@/config/mediaControl";
import {
  CONTACT_EMAIL,
  DEVELOPER_PORTAL,
  EMAIL_RUNE,
  INSTAGRAM,
  NAV_LINKS,
  SOCIAL_LINKS,
  type ChapterId,
} from "@/config/navigation";
import { BURMESE_FONT, BURMESE_FONT_WEIGHT } from "@/config/proverbs";
import type { Dictionary, Lang } from "@/i18n/types";

/* The 3D statues are the frontispiece. Client-only, and only mounted while
   that page is on screen or one turn away. */
const HeroJizo3D = dynamic(() => import("@/components/hero/HeroJizo3D"), {
  ssr: false,
  loading: () => <div className="bg-secondary absolute inset-0" />,
});

/* ---------------------------------------------------------------------------
 * TYPES
 * ------------------------------------------------------------------------ */

/** Where a page can send the reader. "cover" is the title page. */
export type BookTarget = ChapterId | "cover" | "contents" | "contact";

export interface PageCtx {
  goTo: (target: BookTarget) => void;
  /** 1-based page number a target starts on — for the contents page. */
  pageOf: (target: BookTarget) => number;
  /** On screen or one turn away. Gate anything heavy (WebGL) on this. */
  active: boolean;
  t: Dictionary;
  lang: Lang;
}

export interface PageDef {
  key: string;
  /** Running head — a dictionary lookup. Omit on title pages. */
  head?: (t: Dictionary) => string;
  /** Marks the first page of a chapter (or other jump target). */
  anchor?: BookTarget;
  bleed?: boolean;
  /** "dark": a darker, more aged page — the last one. */
  tone?: "dark";
  render: (ctx: PageCtx) => ReactNode;
}

/* ---------------------------------------------------------------------------
 * TYPE SCALE — shared so every page reads as one book. Under :lang(my)
 * globals.css drops the tracking, capitals and italics these carry.
 * ------------------------------------------------------------------------ */

const EYEBROW =
  "font-epic text-ember text-[clamp(0.52rem,1.9cqmin,0.74rem)] tracking-[0.3em] uppercase";
const HEADING =
  "font-epic text-parchment text-[clamp(1.1rem,5cqmin,2.2rem)] leading-[1.12] tracking-[0.02em]";
const BODY =
  "font-script text-parchment/85 text-[clamp(0.92rem,3cqmin,1.28rem)] leading-[1.5] italic";
const PLATE =
  "relative min-h-0 flex-1 overflow-hidden rounded-[1.2cqmin] ring-1 ring-ember/30";

/** Page-sized photos. Pages are at most ~45vw wide on desktop, 100vw alone. */
const PAGE_SIZES = "(min-width: 900px) 45vw, 100vw";
const HALF_SIZES = "(min-width: 900px) 22vw, 50vw";

/* ---------------------------------------------------------------------------
 * POP-OUT — every photograph lifts off the parchment
 *
 * Hover (mouse) or click/tap lifts the plate: it rises, grows a touch and
 * tilts, and a deep drop shadow opens beneath it. The shadow is a separate
 * layer whose OPACITY animates — animating box-shadow itself would repaint
 * the photograph on every frame. A tap pins it up; a second tap sets it down.
 * data-no-turn keeps the tap from also turning the page.
 * ------------------------------------------------------------------------ */

function Pop({
  children,
  className = "",
  tilt = -0.8,
  label,
}: {
  children: ReactNode;
  className?: string;
  tilt?: number;
  label: string;
}) {
  const reduce = useReducedMotion() ?? false;
  const [pinned, setPinned] = useState(false);
  const lifted = { scale: 1.05, y: "-2.5%", rotate: tilt, zIndex: 30 };
  const flat = { scale: 1, y: "0%", rotate: 0, zIndex: 1 };

  return (
    <motion.div
      data-no-turn
      role="button"
      tabIndex={0}
      aria-pressed={pinned}
      aria-label={label}
      className={`relative cursor-zoom-in ${className}`}
      initial={false}
      animate={pinned && !reduce ? lifted : flat}
      whileHover={reduce ? undefined : lifted}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      onClick={() => setPinned((p) => !p)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          setPinned((p) => !p);
        }
      }}
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[1.2cqmin] shadow-[0_3cqmin_6cqmin_rgb(0_0_0/0.75),0_0_0_1px_rgb(240_201_106/0.35)]"
        initial={false}
        animate={{ opacity: pinned ? 1 : 0 }}
        whileHover={{ opacity: 1 }}
      />
      {children}
    </motion.div>
  );
}

/* ---------------------------------------------------------------------------
 * SMALL PARTS
 * ------------------------------------------------------------------------ */

function Rule() {
  return (
    <span
      aria-hidden="true"
      className="via-ember/70 mx-auto my-[2.4cqmin] block h-px w-[30cqmin] bg-linear-to-r from-transparent to-transparent"
    />
  );
}

function Photo({
  asset,
  sizes = PAGE_SIZES,
  crop,
  className = "",
  frame = PLATE,
  contain = false,
}: {
  asset: ImageAsset;
  sizes?: string;
  crop?: string;
  className?: string;
  frame?: string;
  contain?: boolean;
}) {
  return (
    <Pop label={asset.alt || "Photograph"} className={`flex min-h-0 flex-1 flex-col ${className}`}>
      <div className={`${frame} h-full w-full`}>
        <Image
          {...imageProps(asset, {
            fill: true,
            ...(crop !== undefined ? { transformations: crop ? [crop] : [] } : {}),
          })}
          alt={asset.alt}
          sizes={sizes}
          className={contain ? "object-contain" : "object-cover"}
        />
      </div>
    </Pop>
  );
}

/** A looping muted reel that plays only while its page is on screen. */
function Reel({ publicId, label, playLabel }: { publicId: string; label: string; playLabel: string }) {
  const { videoRef, needsTap, play } = useAutoplayReel(true);
  return (
    <div className={`${PLATE} bg-secondary-950`}>
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        poster={cloudinaryVideoPoster(publicId, 960)}
        loop
        muted
        playsInline
        preload="none"
        aria-label={label}
      >
        <source src={cloudinaryVideoUrl(publicId, "webm", ["q_auto", "c_limit", "w_960"])} type="video/webm" />
        <source src={cloudinaryVideoUrl(publicId, "mp4", ["q_auto", "c_limit", "w_960"])} type="video/mp4" />
      </video>
      {needsTap ? (
        <button
          type="button"
          onClick={play}
          aria-label={playLabel}
          className="absolute inset-0 grid place-items-center"
        >
          <span className="bg-void/70 text-ember ring-ember/50 grid h-[12cqmin] w-[12cqmin] place-items-center rounded-full ring-1">
            ▶
          </span>
        </button>
      ) : null}
    </div>
  );
}

/** The opener of every chapter: numeral, rune, title, relic, a window of light. */
function ChapterTitle({
  id,
  t,
  cover,
  children,
}: {
  id: ChapterId;
  t: Dictionary;
  cover: ImageAsset;
  children?: ReactNode;
}) {
  const c = t.chapters[id];
  return (
    <div className="flex h-full flex-col items-center text-center">
      <p className={EYEBROW}>
        {t.ui.chapter} {c.numeral}
      </p>
      <Rune
        name={CHAPTER_RUNES[id]}
        className="text-ember-glow rune-glow mt-[2.4cqmin] h-[9cqmin] w-[5.4cqmin]"
        strokeWidth={1.4}
      />
      <h2 className="font-epic text-parchment mt-[1.6cqmin] text-[clamp(1.5rem,7.4cqmin,3.2rem)] leading-none tracking-[0.06em]">
        {c.label}
      </h2>
      <p className={`${EYEBROW} text-ember/70 mt-[1.6cqmin]`}>{c.relic}</p>
      {/* Arched window: the chapter's light. */}
      <Pop label={cover.alt || c.label} tilt={0} className="mt-[3.4cqmin] flex min-h-0 w-[70%] flex-1">
        <div className="border-ember/40 relative h-full w-full overflow-hidden rounded-t-full border p-[0.8cqmin]">
          <div className="relative h-full w-full overflow-hidden rounded-t-full">
            <Image
              {...imageProps(cover, { fill: true })}
              alt={cover.alt}
              sizes={HALF_SIZES}
              className="object-cover"
            />
            <div className="from-void/60 absolute inset-0 bg-linear-to-t to-transparent" />
          </div>
        </div>
      </Pop>
      {children}
      <p className={`${BODY} mt-[3cqmin] max-w-[85%]`}>{c.blurb}</p>
    </div>
  );
}

function ExternalMark({ t }: { t: Dictionary }) {
  return (
    <>
      {" ↗"}
      <span className="sr-only"> {t.ui.opensNewTab}</span>
    </>
  );
}

/* Chapter-opener stills pulled from reels. */
const ADVENTURE_COVER: ImageAsset = {
  src: cloudinaryVideoPoster(REELS.fuji, 960),
  alt: "Mount Fuji in the far distance",
};
const FORTUNE_COVER: ImageAsset = {
  src: cloudinaryVideoPoster(REELS.oniRider, 960),
  alt: "A masked oni rider on horseback",
};

/** "@johnathan_mt9" from the profile URL — shown on the Instagram cards. */
const INSTAGRAM_HANDLE = INSTAGRAM
  ? `@${new URL(INSTAGRAM.href).pathname.replace(/\//g, "")}`
  : "";

/* ---------------------------------------------------------------------------
 * THE BOOK
 * ------------------------------------------------------------------------ */

export const PAGES: readonly PageDef[] = [
  /* ============================ FRONT MATTER ============================ */
  {
    key: "title",
    anchor: "cover",
    render: ({ t }) => (
      <div className="flex h-full flex-col items-center justify-center text-center">
        <p className={EYEBROW}>{t.title.eyebrow}</p>
        <svg viewBox="0 0 120 120" aria-hidden="true" className="text-ember rune-glow mt-[5cqmin] w-[30cqmin]">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <circle cx="60" cy="60" r="56" />
            <circle cx="60" cy="60" r="50" opacity="0.5" />
            <path d="M60 8 L105 86 L15 86 Z" />
            <path d="M60 112 L15 34 L105 34 Z" />
            <circle cx="60" cy="60" r="16" />
            <path d="M44 60 Q60 48 76 60 Q60 72 44 60 Z" />
            <circle cx="60" cy="60" r="3.5" fill="currentColor" />
          </g>
        </svg>
        <h1 className="font-epic text-parchment mt-[6cqmin] text-[clamp(1.4rem,6.6cqmin,2.9rem)] leading-[1.2] tracking-[0.08em]">
          {t.intro.titleLines[0]}
        </h1>
        <p className="font-script text-ember-glow text-glow-ember mt-[1.4cqmin] text-[clamp(1.3rem,6cqmin,2.5rem)] italic">
          {t.intro.titleLines[1]}
        </p>
        <Rule />
        <p className={`${BODY} max-w-[80%]`}>{t.title.line}</p>
        <p className={`${EYEBROW} text-ember/60 mt-auto`}>{t.title.turnHint}</p>
      </div>
    ),
  },
  {
    key: "frontispiece",
    head: (t) => t.frontispiece.head,
    render: ({ active, t }) => (
      <div className="flex h-full flex-col">
        <div className={`${PLATE} bg-secondary rounded-t-[40cqmin]`}>
          {/* The contain-fit in HeroJizo3D sizes the statues to this window.
              Mounted only near this page: a WebGL context per visit, not one
              held open for the whole book. */}
          {active ? <HeroJizo3D /> : null}
        </div>
        <div className="mt-[3.4cqmin] text-center">
          <p className={EYEBROW}>{t.frontispiece.kicker}</p>
          <p className="font-display text-parchment mt-[1.4cqmin] text-[clamp(1.5rem,7cqmin,3rem)] leading-[1.05] tracking-[-0.02em]">
            {t.frontispiece.name[0]}{" "}
            <span className="text-ember-glow italic">{t.frontispiece.name[1]}</span>
          </p>
        </div>
      </div>
    ),
  },
  {
    key: "contents",
    head: (t) => t.ui.contents,
    anchor: "contents",
    render: ({ goTo, pageOf, t }) => (
      <nav aria-label={t.ui.contents} className="flex h-full flex-col">
        <p className={`${EYEBROW} text-center`}>{t.contents.eyebrow}</p>
        <h2 className={`${HEADING} mt-[1.6cqmin] text-center`}>{t.ui.contents}</h2>
        <Rule />
        <ol className="mt-[2cqmin] flex flex-1 flex-col justify-center gap-[3.2cqmin]">
          {NAV_LINKS.map((link) => {
            const id = link.chapter;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => goTo(id)}
                  className="group flex w-full items-baseline gap-[2.4cqmin] text-left"
                >
                  <Rune
                    name={CHAPTER_RUNES[id]}
                    className="text-ember group-hover:text-ember-glow h-[4.6cqmin] w-[2.8cqmin] shrink-0 self-center transition-colors"
                  />
                  <span className="font-epic text-ember/70 text-[clamp(0.6rem,2.1cqmin,0.82rem)] tracking-[0.2em]">
                    {t.chapters[id].numeral}
                  </span>
                  <span className="font-script text-parchment group-hover:text-ember-glow text-[clamp(1.05rem,4.2cqmin,1.7rem)] italic transition-colors">
                    {t.chapters[id].label}
                  </span>
                  <span aria-hidden="true" className="border-ember/30 mb-[0.8cqmin] flex-1 border-b border-dotted" />
                  <span className="font-epic text-ember text-[clamp(0.62rem,2.2cqmin,0.85rem)]">{pageOf(id)}</span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => goTo("contact")}
              className="group flex w-full items-baseline gap-[2.4cqmin] text-left"
            >
              <Rune name={EMAIL_RUNE.rune} className="text-ember h-[4.6cqmin] w-[2.8cqmin] shrink-0 self-center" />
              <span className="font-script text-parchment/80 group-hover:text-ember-glow text-[clamp(0.95rem,3.6cqmin,1.45rem)] italic transition-colors">
                {t.contents.correspondence}
              </span>
              <span aria-hidden="true" className="border-ember/30 mb-[0.8cqmin] flex-1 border-b border-dotted" />
              <span className="font-epic text-ember text-[clamp(0.62rem,2.2cqmin,0.85rem)]">{pageOf("contact")}</span>
            </button>
          </li>
        </ol>
      </nav>
    ),
  },
  {
    key: "manifesto",
    head: (t) => t.manifesto.head,
    render: ({ t }) => (
      <div className="flex h-full flex-col items-center justify-center text-center">
        <svg viewBox="0 0 100 100" aria-hidden="true" className="text-ember rune-glow w-[22cqmin]">
          <g fill="none" stroke="currentColor" strokeWidth="1.2">
            <polygon points="50,2 98,26 98,74 50,98 2,74 2,26" />
            <polygon points="50,14 86,32 86,68 50,86 14,68 14,32" opacity="0.5" />
            <path d="M50 30 V70 M34 42 L66 58 M66 42 L34 58" />
          </g>
        </svg>
        <p className={`${EYEBROW} mt-[5cqmin]`}>{t.manifesto.eyebrow}</p>
        <p className="font-display text-ember-glow text-glow-ember mt-[2cqmin] text-[clamp(1.2rem,5.6cqmin,2.4rem)] leading-tight">
          {t.manifesto.lineA}
        </p>
        <p className={`${BODY} mt-[1.6cqmin] text-[clamp(1rem,3.6cqmin,1.5rem)]`}>{t.manifesto.lineB}</p>
        <Rule />
        <ul className="grid w-full grid-cols-2 gap-x-[3cqmin] gap-y-[2.8cqmin] text-left">
          {t.manifesto.practices.map((p, i) => (
            <li key={p} className="flex gap-[1.6cqmin]">
              <span className="font-epic text-ember text-[clamp(0.55rem,1.9cqmin,0.72rem)]">0{i + 1}</span>
              <span className="font-sans text-parchment/80 text-[clamp(0.55rem,1.9cqmin,0.74rem)] leading-snug tracking-[0.14em] uppercase">
                {p}
              </span>
            </li>
          ))}
        </ul>
      </div>
    ),
  },

  /* ======================== I · ABOUT THE AUTHOR ======================== */
  {
    key: "about-title",
    anchor: "about",
    render: ({ t }) => (
      <div className="flex h-full flex-col items-center text-center">
        <p className={EYEBROW}>
          {t.ui.chapter} {t.chapters.about.numeral}
        </p>
        <h2 className="font-epic text-parchment mt-[1.4cqmin] text-[clamp(1.2rem,5.4cqmin,2.4rem)] leading-[1.15] tracking-[0.05em]">
          {t.chapters.about.label}
        </h2>
        {/* The author's portrait — the largest thing on the page. */}
        <Pop label={MEDIA.landing.portrait.alt} tilt={0} className="mt-[3cqmin] flex min-h-0 w-[78%] flex-1">
          <div className="border-ember/50 relative h-full w-full overflow-hidden rounded-t-full border p-[0.8cqmin] shadow-[0_0_5cqmin_rgb(240_201_106/0.15)]">
            <div className="relative h-full w-full overflow-hidden rounded-t-full">
              <Image
                {...imageProps(MEDIA.landing.portrait, {
                  fill: true,
                  priority: false,
                  transformations: ["c_fill,g_auto,ar_3:4"],
                })}
                alt={MEDIA.landing.portrait.alt}
                sizes={HALF_SIZES}
                className="object-cover"
              />
            </div>
          </div>
        </Pop>
        <p className="font-display text-ember-glow text-glow-ember mt-[3cqmin] text-[clamp(1.4rem,6.4cqmin,2.8rem)] leading-[1.1]">
          {t.about.name}
        </p>
        <p className={`${EYEBROW} mt-[1.4cqmin]`}>{t.about.role}</p>
        <p className={`${BODY} mt-[2cqmin] max-w-[88%] text-[clamp(0.85rem,2.7cqmin,1.15rem)]`}>
          {t.chapters.about.blurb}
        </p>
      </div>
    ),
  },
  {
    key: "about-inscription",
    head: (t) => t.chapters.about.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col items-center justify-center text-center">
        <p className={EYEBROW}>{t.about.inscriptionEyebrow}</p>
        <Rule />
        <div className="space-y-[2cqmin]">
          {t.about.inscription.map((line) => (
            <p key={line} className="font-script text-parchment text-[clamp(1.05rem,4cqmin,1.7rem)] leading-snug italic">
              {line}
            </p>
          ))}
        </div>
        <Rule />
        <p className={`${EYEBROW} text-ember/60`}>{t.about.inscriptionNote}</p>
      </div>
    ),
  },
  {
    key: "about-folios",
    head: (t) => t.chapters.about.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <p className={`${EYEBROW} text-center`}>{t.about.foliosEyebrow}</p>
        <Rule />
        <ol className="flex flex-1 flex-col justify-around">
          {t.about.folios.map((f) => (
            <li key={f.numeral} className="flex items-baseline gap-[2.4cqmin]">
              <span className="font-epic text-ember-glow text-glow-ember w-[7cqmin] shrink-0 text-right text-[clamp(0.8rem,3cqmin,1.2rem)]">
                {f.numeral}
              </span>
              <div className="min-w-0">
                <p className="font-epic text-parchment text-[clamp(0.8rem,3cqmin,1.2rem)] tracking-[0.04em]">{f.title}</p>
                <p className="font-script text-parchment/60 text-[clamp(0.8rem,2.6cqmin,1.05rem)] italic">
                  {f.place} · {f.era}
                  {f.body.length === 0 ? ` — ${t.about.sealed}` : ""}
                </p>
                {f.body[0] ? (
                  <p className="font-script text-parchment/80 mt-[0.6cqmin] line-clamp-3 text-[clamp(0.8rem,2.6cqmin,1.05rem)]">
                    {f.body[0]}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    ),
  },

  /* ============================ II · ADVENTURE ============================ */
  {
    key: "adventure-title",
    anchor: "adventure",
    render: ({ t }) => <ChapterTitle id="adventure" t={t} cover={ADVENTURE_COVER} />,
  },
  {
    key: "adventure-pillars",
    head: (t) => t.chapters.adventure.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{t.adventure.pillarsEyebrow}</p>
        <h3 className={`${HEADING} mt-[1.4cqmin]`}>{t.adventure.pillarsHeading}</h3>
        <ul className="mt-[3cqmin] grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-[1.6cqmin]">
          {MEDIA.pillars.map((p, i) => {
            const words = t.adventure.pillars[p.id as keyof Dictionary["adventure"]["pillars"]];
            return (
              <li key={p.id} className="flex min-h-0">
                <Pop label={p.alt} tilt={i % 2 ? 1 : -1} className="flex min-h-0 flex-1">
                  <div className="relative h-full w-full overflow-hidden rounded-[1cqmin] ring-1 ring-ember/25">
                    <Image
                      {...imageProps(p, { fill: true, transformations: ["c_fill,g_auto,ar_2:3"] })}
                      alt={p.alt}
                      sizes="(min-width: 900px) 15vw, 33vw"
                      className="object-cover"
                    />
                    <div className="from-void/90 absolute inset-0 bg-linear-to-t via-transparent to-transparent" />
                    <p className="font-script text-parchment absolute inset-x-0 bottom-[1.2cqmin] px-[1cqmin] text-center text-[clamp(0.7rem,2.4cqmin,1rem)] leading-tight italic">
                      {words.title}
                    </p>
                  </div>
                </Pop>
              </li>
            );
          })}
        </ul>
      </div>
    ),
  },
  {
    key: "adventure-hozugawa",
    head: (t) => t.chapters.adventure.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{t.adventure.hozugawa.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.4cqmin]`}>{t.adventure.hozugawa.heading}</h3>
        <div className="mt-[3cqmin] flex min-h-0 flex-1 flex-col">
          <Reel publicId={MEDIA.reelStory.video} label={MEDIA.reelStory.alt} playLabel={t.ui.playVideo} />
        </div>
        <blockquote className={`${BODY} mt-[3cqmin]`}>{t.adventure.hozugawa.quote}</blockquote>
        <p className={`${EYEBROW} text-ember/60 mt-[1.6cqmin]`}>— {t.adventure.hozugawa.attribution}</p>
      </div>
    ),
  },
  {
    key: "adventure-rapids",
    head: (t) => t.chapters.adventure.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <div className="flex min-h-0 flex-1 flex-col">
          <Reel publicId={MEDIA.splashReel.video} label={MEDIA.splashReel.alt} playLabel={t.ui.playVideo} />
        </div>
        <p className={`${EYEBROW} mt-[3.4cqmin]`}>{t.adventure.rapids.eyebrow}</p>
        <p className="font-display text-ember-glow mt-[1.6cqmin] text-[clamp(0.95rem,3.4cqmin,1.4rem)] leading-[1.5]">
          {t.adventure.rapids.body}
        </p>
      </div>
    ),
  },
  {
    /* The Instagram diary: two posts side by side, whole. No crop — each
       sits in its card with object-contain, scaled down to fit. */
    key: "adventure-instagram",
    head: (t) => t.chapters.adventure.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{t.adventure.instagram.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{t.adventure.instagram.heading}</h3>
        <div className="mt-[2.6cqmin] grid min-h-0 flex-1 grid-cols-2 gap-[2.4cqmin]">
          {[MEDIA.travel.ikoma, MEDIA.travel.osakaCollage].map((post, i) => (
            <figure
              key={post.src}
              className="border-ember/25 flex min-h-0 flex-col overflow-hidden rounded-[1.2cqmin] border bg-black/25 p-[1.4cqmin]"
            >
              <figcaption className="flex items-center gap-[1.2cqmin] pb-[1.2cqmin]">
                <span className="relative h-[4.4cqmin] w-[4.4cqmin] shrink-0 overflow-hidden rounded-full ring-1 ring-ember/60">
                  <Image
                    {...imageProps(MEDIA.landing.portrait, { fill: true, transformations: ["c_fill,g_face,ar_1:1"] })}
                    alt=""
                    sizes="48px"
                    className="object-cover"
                  />
                </span>
                <span className="text-parchment/80 min-w-0 truncate font-sans text-[clamp(0.5rem,1.7cqmin,0.7rem)] tracking-[0.04em]">
                  {INSTAGRAM_HANDLE}
                </span>
              </figcaption>
              <Photo asset={post} sizes={HALF_SIZES} crop="" contain frame="relative min-h-0 flex-1 overflow-hidden rounded-[0.8cqmin] bg-black/30" />
              <p className="font-script text-parchment/75 pt-[1.2cqmin] text-[clamp(0.7rem,2.3cqmin,0.95rem)] leading-tight italic">
                {t.adventure.instagram.captions[i]}
              </p>
            </figure>
          ))}
        </div>
        <p className={`${BODY} mt-[2.4cqmin] text-[clamp(0.85rem,2.7cqmin,1.15rem)]`}>{t.adventure.instagram.body}</p>
        {INSTAGRAM ? (
          <a
            href={INSTAGRAM.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-epic text-ember-glow hover:text-parchment mt-[1.6cqmin] self-start text-[clamp(0.52rem,1.8cqmin,0.72rem)] tracking-[0.22em] uppercase transition-colors"
          >
            {t.adventure.instagram.follow}
            <ExternalMark t={t} />
          </a>
        ) : null}
      </div>
    ),
  },
  {
    key: "adventure-nepal",
    head: (t) => t.chapters.adventure.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{t.adventure.nepal.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{t.adventure.nepal.heading}</h3>
        <p className={`${BODY} mt-[1.6cqmin]`}>{t.adventure.nepal.body}</p>
        <Photo asset={MEDIA.travel.nepaliScrapbook} contain className="mt-[3cqmin]" />
      </div>
    ),
  },

  /* ============================ III · ART ============================ */
  {
    key: "art-title",
    anchor: "art",
    render: ({ t }) => <ChapterTitle id="art" t={t} cover={MEDIA.collage.indra} />,
  },
  ...[
    [MEDIA.collage.torii, MEDIA.collage.still, MEDIA.collage.joso, MEDIA.collage.indra],
    [MEDIA.collage.bikeShadow, MEDIA.collage.osakaSky, MEDIA.collage.lotus, MEDIA.collage.gadotpwal],
  ].map(
    (plates, n): PageDef => ({
      key: `art-collage-${n}`,
      head: (t) => t.chapters.art.label,
      render: ({ t }) => (
        <div className="flex h-full flex-col">
          <p className={EYEBROW}>{t.art.collage[n]!.eyebrow}</p>
          <h3 className={`${HEADING} mt-[1.2cqmin]`}>{t.art.collage[n]!.heading}</h3>
          <div className="mt-[3cqmin] grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-[2cqmin]">
            {plates.map((p, i) => (
              <Photo key={p.src} asset={p} sizes={HALF_SIZES} className={i % 3 === 0 ? "rotate-[0.6deg]" : "-rotate-[0.8deg]"} />
            ))}
          </div>
        </div>
      ),
    }),
  ),
  {
    key: "art-proverbs",
    head: (t) => t.chapters.art.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col items-center justify-center text-center">
        <p className={EYEBROW}>စကားပုံ · {t.art.proverbsEyebrow}</p>
        <Rule />
        {PROVERBS.centre.map((p) => (
          <p
            key={p}
            lang="my"
            className="text-ember-glow text-glow-ember mt-[1.4cqmin] text-[clamp(1.1rem,5cqmin,2.1rem)] leading-[1.6]"
            style={{ fontFamily: BURMESE_FONT, fontWeight: BURMESE_FONT_WEIGHT }}
          >
            {p}
          </p>
        ))}
        <Rule />
        <ul lang="my" className="space-y-[1.4cqmin]">
          {PROVERBS.cast.map((p) => (
            <li
              key={p}
              className="text-parchment/75 text-[clamp(0.8rem,2.8cqmin,1.1rem)] leading-[1.8]"
              style={{ fontFamily: BURMESE_FONT, fontWeight: BURMESE_FONT_WEIGHT }}
            >
              {p}
            </li>
          ))}
        </ul>
      </div>
    ),
  },

  /* ============================ IV · TECH ============================ */
  {
    key: "tech-title",
    anchor: "tech",
    render: ({ t }) => <ChapterTitle id="tech" t={t} cover={MEDIA.pillars[5]} />,
  },
  {
    key: "tech-portal",
    head: (t) => t.chapters.tech.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col items-center text-center">
        <p className={EYEBROW}>{t.tech.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.4cqmin]`}>{t.tech.heading}</h3>
        <p className={`${BODY} mt-[2cqmin] max-w-[90%]`}>{t.tech.body}</p>
        <a
          href={DEVELOPER_PORTAL.href}
          target="_blank"
          rel="noopener noreferrer"
          className="group mt-[3cqmin] flex min-h-0 w-[58%] flex-1 flex-col items-center"
        >
          <div className="from-electric-glow via-electric to-electric-deep shadow-electric relative min-h-0 w-full flex-1 overflow-hidden rounded-t-[30cqmin] rounded-b-[8cqmin] bg-linear-to-b p-[0.6cqmin] transition-transform duration-500 group-hover:-translate-y-[1.5%] group-hover:scale-[1.03]">
            <div className="relative h-full w-full overflow-hidden rounded-t-[30cqmin] rounded-b-[7.4cqmin]">
              <Image
                {...imageProps(MEDIA.portal, { fill: true })}
                alt={MEDIA.portal.alt}
                sizes={HALF_SIZES}
                className="object-cover"
              />
            </div>
          </div>
          <span className="font-epic text-electric-glow mt-[2.4cqmin] text-[clamp(0.55rem,1.9cqmin,0.74rem)] tracking-[0.26em] uppercase">
            {t.tech.cta}
            <ExternalMark t={t} />
          </span>
        </a>
        <ul className="mt-[3cqmin] flex flex-wrap justify-center gap-x-[3cqmin] gap-y-[1cqmin]">
          {t.manifesto.practices.map((p) => (
            <li key={p} className="font-sans text-parchment/60 text-[clamp(0.5rem,1.7cqmin,0.66rem)] tracking-[0.16em] uppercase">
              {p}
            </li>
          ))}
        </ul>
      </div>
    ),
  },

  /* ============================ V · FORTUNE ============================ */
  {
    key: "fortune-title",
    anchor: "fortune",
    render: ({ t }) => <ChapterTitle id="fortune" t={t} cover={FORTUNE_COVER} />,
  },
  {
    key: "fortune-philosophy",
    head: (t) => t.chapters.fortune.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <Photo asset={PHILOSOPHY_IMAGE} />
        <p className={`${EYEBROW} mt-[3cqmin]`}>{t.fortune.philosophy.label}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{t.fortune.philosophy.heading}</h3>
        <p className={`${BODY} mt-[1.6cqmin]`}>{t.fortune.philosophy.body}</p>
      </div>
    ),
  },
  {
    key: "fortune-tarot",
    head: (t) => t.chapters.fortune.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{t.fortune.tarot.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{t.fortune.tarot.heading}</h3>
        <p className={`${BODY} mt-[1.6cqmin]`}>{t.fortune.tarot.body}</p>
        <div className="mt-[3cqmin] grid min-h-0 flex-1 grid-cols-2 gap-[2cqmin]">
          <Photo asset={MEDIA.tarot.runic} sizes={HALF_SIZES} />
          <Photo asset={MEDIA.tarot.desk} sizes={HALF_SIZES} />
        </div>
      </div>
    ),
  },
  {
    key: "fortune-vedin",
    head: (t) => `${t.chapters.fortune.label} · Vedin`,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{t.fortune.vedin.label}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{t.fortune.vedin.heading}</h3>
        <Photo asset={VEDIN.showcase} crop="" className="mt-[2.4cqmin]" />
        <p className={`${BODY} mt-[2.4cqmin]`}>{t.fortune.vedin.body}</p>
        <a
          href={VEDIN.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-epic text-ember-glow text-glow-ember ring-ember/50 hover:bg-ember/10 mt-[2.4cqmin] self-start rounded-full px-[3.4cqmin] py-[1.4cqmin] text-[clamp(0.55rem,1.9cqmin,0.74rem)] tracking-[0.22em] uppercase ring-1 transition-colors"
        >
          {t.fortune.vedin.cta}
          <ExternalMark t={t} />
        </a>
      </div>
    ),
  },
  {
    key: "fortune-spread",
    head: (t) => t.chapters.fortune.label,
    render: ({ t }) => (
      <div className="flex h-full flex-col">
        <Photo asset={MEDIA.tarot.spread} />
        <p className="font-display text-parchment mt-[3.4cqmin] text-center text-[clamp(1.2rem,5.4cqmin,2.3rem)] leading-[1.2]">
          {t.fortune.tarot.spreadLine}
        </p>
        <p className={`${BODY} mt-[1.4cqmin] text-center`}>{t.fortune.tarot.spreadSub}</p>
      </div>
    ),
  },
  {
    key: "fortune-verse",
    bleed: true,
    render: ({ t }) => (
      <div className="absolute inset-0">
        <Image
          {...imageProps(SACRED_VERSE.backdrop, { fill: true })}
          alt=""
          sizes={PAGE_SIZES}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_50%,rgb(6_8_11/0.55),rgb(6_8_11/0.88))]" />
        <div className="absolute inset-[12cqmin] flex flex-col items-center justify-center text-center">
          <p className={EYEBROW}>{t.fortune.verseEyebrow}</p>
          <Rule />
          <p
            lang={SACRED_VERSE.lang}
            className="font-myanmar verse-glow bg-linear-to-r from-[#bf953f] via-[#fcf6ba] to-[#b38728] bg-clip-text text-[clamp(1.2rem,5.6cqmin,2.4rem)] leading-[1.9] text-transparent"
          >
            {SACRED_VERSE.verse}
          </p>
        </div>
      </div>
    ),
  },

  /* ============================ BACK MATTER ============================ */
  {
    key: "correspondence",
    head: (t) => t.correspondence.head,
    anchor: "contact",
    render: ({ t }) => (
      <div className="flex h-full flex-col justify-center">
        <p className={EYEBROW}>{t.correspondence.eyebrow}</p>
        <h2 className="font-epic text-parchment mt-[2cqmin] text-[clamp(1.5rem,7.4cqmin,3.2rem)] leading-[1.15]">
          {t.correspondence.heading[0]}{" "}
          <span className="font-script text-ember-glow text-glow-ember italic">{t.correspondence.heading[1]}</span>
        </h2>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="font-display text-parchment hover:text-ember-glow border-ember/40 mt-[5cqmin] self-start border-b pb-[1cqmin] text-[clamp(0.95rem,4.2cqmin,1.8rem)] break-all transition-colors"
        >
          {CONTACT_EMAIL}
        </a>
        {SOCIAL_LINKS.length > 0 ? (
          <>
            <p className={`${EYEBROW} text-ember/60 mt-[7cqmin]`}>{t.correspondence.waystones}</p>
            <ul className="mt-[2.4cqmin] space-y-[2cqmin]">
              {SOCIAL_LINKS.map((s) => (
                <li key={s.id}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-[2.4cqmin]">
                    <Rune name={s.rune} className="text-ember group-hover:text-ember-glow h-[5cqmin] w-[3cqmin] transition-colors" />
                    <span className="font-script text-parchment group-hover:text-ember-glow text-[clamp(1rem,3.8cqmin,1.5rem)] italic transition-colors">
                      {s.label}
                    </span>
                    <span className="font-epic text-ember/50 text-[clamp(0.5rem,1.7cqmin,0.66rem)] tracking-[0.2em] uppercase">
                      {t.correspondence.runeNames[s.id]}
                    </span>
                    <span className="sr-only"> {t.ui.opensNewTab}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    ),
  },
  {
    key: "colophon",
    head: (t) => t.colophon.head,
    tone: "dark",
    /* The global footer lives here now, and only here: the last page —
       darker and older than the rest, and headed "ပြီးပါပြီ" (The End). */
    render: ({ goTo, pageOf, t }) => (
      <footer className="flex h-full flex-col">
        <div className="text-center">
          <p
            lang="my"
            className="font-myanmar text-ember-glow text-glow-ember text-[clamp(1.8rem,9cqmin,3.6rem)] leading-[1.35]"
          >
            {t.colophon.endTitle}
          </p>
          {t.colophon.endSub ? <p className={`${EYEBROW} text-ember/70 mt-[0.6cqmin]`}>{t.colophon.endSub}</p> : null}
        </div>
        <Rule />
        <p className="font-script text-parchment text-[clamp(0.95rem,3.8cqmin,1.6rem)] leading-[1.25] italic">
          {t.manifesto.lineA};
          <br />
          <span className="text-ember-glow">{t.manifesto.lineB}</span>
        </p>
        <Rule />
        <div className="grid grid-cols-2 gap-[4cqmin]">
          <nav aria-label={t.colophon.index}>
            <p className={EYEBROW}>{t.colophon.index}</p>
            <ul className="mt-[1.6cqmin] space-y-[1cqmin]">
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <button
                    type="button"
                    onClick={() => goTo(l.chapter)}
                    className="font-script text-parchment/85 hover:text-ember-glow text-left text-[clamp(0.9rem,3cqmin,1.2rem)] italic transition-colors"
                  >
                    {t.chapters[l.chapter].label}{" "}
                    <span className="font-epic text-ember/60 text-[0.7em] not-italic">{pageOf(l.chapter)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className={EYEBROW}>{t.colophon.connect}</p>
            <ul className="mt-[1.6cqmin] space-y-[1cqmin]">
              {SOCIAL_LINKS.map((s) => (
                <li key={s.id}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-script text-parchment/85 hover:text-ember-glow text-[clamp(0.9rem,3cqmin,1.2rem)] italic transition-colors"
                  >
                    {s.label}
                    <span className="sr-only"> {t.ui.opensNewTab}</span>
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-parchment/70 hover:text-ember-glow text-[clamp(0.6rem,2cqmin,0.8rem)] break-all transition-colors"
                >
                  {CONTACT_EMAIL}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <p className={`${BODY} mt-[3cqmin] text-[clamp(0.75rem,2.4cqmin,1rem)]`}>{t.colophon.brandLine}</p>
        <div className="mt-auto flex items-end justify-between gap-[3cqmin]">
          <p className="font-sans text-parchment/60 text-[clamp(0.52rem,1.8cqmin,0.7rem)] tracking-[0.04em]">
            © {COPYRIGHT_YEAR} {t.about.name}. {t.colophon.rights}
          </p>
          <button
            type="button"
            onClick={() => goTo("cover")}
            className="font-epic text-ember hover:text-ember-glow ring-ember/40 shrink-0 rounded-full px-[2.4cqmin] py-[1cqmin] text-[clamp(0.5rem,1.7cqmin,0.66rem)] tracking-[0.18em] uppercase ring-1 transition-colors"
          >
            ↺ {t.colophon.restart}
          </button>
        </div>
        <p className={`${EYEBROW} text-ember/55 mt-[2.4cqmin] text-center`}>{t.ui.closeHint} ›</p>
      </footer>
    ),
  },
];
