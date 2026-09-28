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
 *  EVERY PAGE MUST FIT. Pages never scroll. Sizes are in container units
 *  (cqmin etc.) against the page, and anything that can grow — a photograph
 *  — is a `min-h-0 flex-1` box that shrinks first, so type never gets pushed
 *  off the edge. When a block of copy is too long for one page it is split
 *  across two (the Burmese translations get their own facing page).
 *
 *  To add a page: add an entry to PAGES in the right place. Chapter starts,
 *  the contents page and the folios all renumber themselves.
 * ============================================================================
 */

import dynamic from "next/dynamic";
import Image from "next/image";
import type { ReactNode } from "react";

import Rune, { type RuneName } from "@/components/mystic/Rune";
import { useAutoplayReel } from "@/hooks/useAutoplayReel";
import {
  COLLAGE_PAGES,
  COLOPHON,
  CORRESPONDENCE,
  FORTUNE_TITLE,
  FRONTISPIECE,
  HOZUGAWA,
  IKOMA,
  MANIFESTO,
  NEPAL,
  PHILOSOPHY,
  PILLARS_PAGE,
  PROVERBS_PAGE,
  RAPIDS,
  SACRED_VERSE,
  TAROT,
  TECH_PAGE,
  TITLE_PAGE,
  VEDIN,
} from "@/config/bookContent";
import { ARTIFACTS, FOLIOS, INSCRIPTION } from "@/config/journal";
import {
  MEDIA,
  cloudinaryVideoPoster,
  cloudinaryVideoUrl,
  imageProps,
  type ImageAsset,
} from "@/config/mediaControl";
import {
  BRAND,
  CONTACT_EMAIL,
  DEVELOPER_PORTAL,
  EMAIL_RUNE,
  NAV_LINKS,
  SOCIAL_LINKS,
  type ChapterId,
} from "@/config/navigation";
import { BURMESE_FONT, BURMESE_FONT_WEIGHT } from "@/config/proverbs";

/* The 3D statues are the frontispiece. Client-only, and only fetched when
   that page is actually mounted (Book mounts a few pages around the reader). */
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
}

export interface PageDef {
  key: string;
  /** Running head. Omit on title pages. */
  head?: string;
  /** Marks the first page of a chapter (or other jump target). */
  anchor?: BookTarget;
  bleed?: boolean;
  render: (ctx: PageCtx) => ReactNode;
}

/* ---------------------------------------------------------------------------
 * TYPE SCALE — shared so every page reads as one book
 * ------------------------------------------------------------------------ */

const EYEBROW =
  "font-epic text-ember text-[clamp(0.52rem,1.9cqmin,0.74rem)] tracking-[0.3em] uppercase";
const HEADING =
  "font-epic text-parchment text-[clamp(1.1rem,5cqmin,2.2rem)] leading-[1.12] tracking-[0.02em]";
const BODY =
  "font-script text-parchment/85 text-[clamp(0.92rem,3cqmin,1.28rem)] leading-[1.5] italic";
const MYANMAR =
  "font-myanmar text-parchment/80 text-[clamp(0.78rem,2.45cqmin,1rem)] leading-[1.95]";
const PLATE =
  "relative min-h-0 flex-1 overflow-hidden rounded-[1.2cqmin] ring-1 ring-ember/30 shadow-[0_0_4cqmin_rgb(0_0_0/0.6)]";

/** Page-sized photos. Pages are at most ~45vw wide on desktop, 100vw alone. */
const PAGE_SIZES = "(min-width: 900px) 45vw, 100vw";
const HALF_SIZES = "(min-width: 900px) 22vw, 50vw";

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
  className = PLATE,
}: {
  asset: ImageAsset;
  sizes?: string;
  crop?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <Image
        {...imageProps(asset, {
          fill: true,
          ...(crop ? { transformations: [crop] } : {}),
        })}
        alt={asset.alt}
        sizes={sizes}
        className="object-cover"
      />
    </div>
  );
}

/** A looping muted reel that plays only while its page is on screen. */
function Reel({ publicId, label }: { publicId: string; label: string }) {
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
          aria-label="Play video"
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

/** The opener of every chapter: numeral, rune, title, blurb, a window of light. */
function ChapterTitle({
  numeral,
  title,
  blurb,
  rune,
  relic,
  cover,
  extra,
}: {
  numeral: string;
  title: string;
  blurb: string;
  rune: RuneName;
  relic?: string;
  cover: ImageAsset;
  extra?: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col items-center text-center">
      <p className={EYEBROW}>Chapter {numeral}</p>
      <Rune
        name={rune}
        className="text-ember-glow rune-glow mt-[2.4cqmin] h-[9cqmin] w-[5.4cqmin]"
        strokeWidth={1.4}
      />
      <h2 className="font-epic text-parchment mt-[1.6cqmin] text-[clamp(1.6rem,8cqmin,3.4rem)] leading-none tracking-[0.06em]">
        {title}
      </h2>
      {relic ? <p className={`${EYEBROW} text-ember/70 mt-[1.6cqmin]`}>{relic}</p> : null}
      {/* Arched window: the chapter's light. */}
      <div className="border-ember/40 relative mt-[3.4cqmin] min-h-0 w-[70%] flex-1 overflow-hidden rounded-t-full border p-[0.8cqmin]">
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
      <p className={`${BODY} mt-[3cqmin] max-w-[85%]`}>{blurb}</p>
      {extra}
    </div>
  );
}

const chapter = (id: ChapterId) => NAV_LINKS.find((l) => l.href === `/${id}`)!;

/* Chapter covers. Stills pulled from the reels where the chapter's own cover
   in mediaControl is still a local placeholder. */
const ADVENTURE_COVER: ImageAsset = {
  src: cloudinaryVideoPoster("v1787505505/far_Mt.fuji_yl2jj2", 960),
  alt: "Mount Fuji in the far distance",
};
const FORTUNE_COVER: ImageAsset = {
  src: cloudinaryVideoPoster("v1787477082/mask_oni_horseriding_edouud", 960),
  alt: "A masked oni rider on horseback",
};

/* ---------------------------------------------------------------------------
 * THE BOOK
 * ------------------------------------------------------------------------ */

export const PAGES: readonly PageDef[] = [
  /* ============================ FRONT MATTER ============================ */
  {
    key: "title",
    anchor: "cover",
    render: () => (
      <div className="flex h-full flex-col items-center justify-center text-center">
        <p className={EYEBROW}>Liber Primus</p>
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
        <h1 className="font-epic text-parchment mt-[6cqmin] text-[clamp(1.4rem,6.6cqmin,2.9rem)] leading-[1.1] tracking-[0.08em]">
          {TITLE_PAGE.heading}
        </h1>
        <p className="font-script text-ember-glow text-glow-ember mt-[1.4cqmin] text-[clamp(1.3rem,6cqmin,2.5rem)] italic">
          {TITLE_PAGE.sub}
        </p>
        <Rule />
        <p className={`${BODY} max-w-[80%]`}>{TITLE_PAGE.line}</p>
        <p className={`${EYEBROW} text-ember/60 mt-auto`}>
          Turn the page · swipe · scroll
        </p>
      </div>
    ),
  },
  {
    key: "frontispiece",
    head: "Frontispiece",
    render: ({ active }) => (
      <div className="flex h-full flex-col">
        <div className={`${PLATE} bg-secondary rounded-t-[40cqmin]`}>
          {/* The contain-fit in HeroJizo3D sizes the statues to this window.
              Mounted only near this page: a WebGL context per visit, not one
              held open for the whole book. */}
          {active ? <HeroJizo3D /> : null}
        </div>
        <div className="mt-[3.4cqmin] text-center">
          <p className={EYEBROW}>{FRONTISPIECE.kicker}</p>
          <p className="font-display text-parchment mt-[1.4cqmin] text-[clamp(1.5rem,7cqmin,3rem)] leading-[0.95] tracking-[-0.02em]">
            {FRONTISPIECE.name[0]}{" "}
            <span className="text-ember-glow italic">{FRONTISPIECE.name[1]}</span>
          </p>
        </div>
      </div>
    ),
  },
  {
    key: "contents",
    head: "Contents",
    anchor: "contents",
    render: ({ goTo, pageOf }) => (
      <nav aria-label="Chapters" className="flex h-full flex-col">
        <p className={`${EYEBROW} text-center`}>Index Capitulorum</p>
        <h2 className={`${HEADING} mt-[1.6cqmin] text-center`}>Contents</h2>
        <Rule />
        <ol className="mt-[2cqmin] flex flex-1 flex-col justify-center gap-[3.2cqmin]">
          {NAV_LINKS.map((link, i) => {
            const id = link.chapter;
            const rune = id === "about" ? "isa" : ARTIFACTS[id].rune;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => goTo(id)}
                  className="group flex w-full items-baseline gap-[2.4cqmin] text-left"
                >
                  <Rune
                    name={rune}
                    className="text-ember group-hover:text-ember-glow h-[4.6cqmin] w-[2.8cqmin] shrink-0 self-center transition-colors"
                  />
                  <span className="font-epic text-ember/70 text-[clamp(0.6rem,2.1cqmin,0.82rem)] tracking-[0.2em]">
                    {["I", "II", "III", "IV", "V"][i]}
                  </span>
                  <span className="font-script text-parchment group-hover:text-ember-glow text-[clamp(1.05rem,4.2cqmin,1.7rem)] italic transition-colors">
                    {link.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className="border-ember/30 mb-[0.8cqmin] flex-1 border-b border-dotted"
                  />
                  <span className="font-epic text-ember text-[clamp(0.62rem,2.2cqmin,0.85rem)]">
                    {pageOf(id)}
                  </span>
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
                Correspondence & Index
              </span>
              <span aria-hidden="true" className="border-ember/30 mb-[0.8cqmin] flex-1 border-b border-dotted" />
              <span className="font-epic text-ember text-[clamp(0.62rem,2.2cqmin,0.85rem)]">
                {pageOf("contact")}
              </span>
            </button>
          </li>
        </ol>
      </nav>
    ),
  },
  {
    key: "manifesto",
    head: "The Author",
    render: () => (
      <div className="flex h-full flex-col items-center text-center">
        <div className="clip-hexagon bg-ember/70 relative mx-auto aspect-square min-h-0 w-[52%] shrink p-[0.5cqmin]">
          <div className="clip-hexagon relative h-full w-full overflow-hidden">
            <Image
              {...imageProps(MEDIA.landing.portrait, { fill: true, transformations: ["c_fill,g_auto,ar_1:1"] })}
              alt={MEDIA.landing.portrait.alt}
              sizes={HALF_SIZES}
              className="object-cover"
            />
          </div>
        </div>
        <p className={`${EYEBROW} mt-[4cqmin]`}>Manifesto</p>
        <p className="font-display text-ember-glow text-glow-ember mt-[1.6cqmin] text-[clamp(1.05rem,4.6cqmin,2rem)] leading-tight">
          {MANIFESTO.lineA}
        </p>
        <p className={`${BODY} mt-[1cqmin]`}>{MANIFESTO.lineB}</p>
        <Rule />
        <ul className="grid w-full grid-cols-2 gap-x-[3cqmin] gap-y-[2.4cqmin] text-left">
          {MANIFESTO.practices.map((p, i) => (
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

  /* ============================ I · ABOUT ME ============================ */
  {
    key: "about-title",
    anchor: "about",
    render: () => (
      <ChapterTitle
        numeral="I"
        title="About Me"
        blurb={chapter("about").blurb}
        rune="isa"
        relic="The Journal"
        cover={MEDIA.chapters.about}
      />
    ),
  },
  {
    key: "about-inscription",
    head: "About Me",
    render: () => (
      <div className="flex h-full flex-col items-center justify-center text-center">
        <p className={EYEBROW}>The Inscription</p>
        <Rule />
        <div className="space-y-[2cqmin]">
          {INSCRIPTION.map((line) => (
            <p key={line} className="font-script text-parchment text-[clamp(1.05rem,4cqmin,1.7rem)] leading-snug italic">
              {line}
            </p>
          ))}
        </div>
        <Rule />
        <p className={`${EYEBROW} text-ember/60`}>Found in the margin of the first folio</p>
      </div>
    ),
  },
  {
    key: "about-folios",
    head: "About Me",
    render: () => (
      <div className="flex h-full flex-col">
        <p className={`${EYEBROW} text-center`}>The Folios</p>
        <Rule />
        <ol className="flex flex-1 flex-col justify-around">
          {FOLIOS.map((f) => (
            <li key={f.numeral} className="flex items-baseline gap-[2.4cqmin]">
              <span className="font-epic text-ember-glow text-glow-ember w-[7cqmin] shrink-0 text-right text-[clamp(0.8rem,3cqmin,1.2rem)]">
                {f.numeral}
              </span>
              <div className="min-w-0">
                <p className="font-epic text-parchment text-[clamp(0.8rem,3cqmin,1.2rem)] tracking-[0.04em]">
                  {f.title}
                </p>
                <p className="font-script text-parchment/60 text-[clamp(0.8rem,2.6cqmin,1.05rem)] italic">
                  {f.place} · {f.era}
                  {f.body.length === 0 ? " — sealed" : ""}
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
    render: () => (
      <ChapterTitle
        numeral="II"
        title="Adventure"
        blurb={chapter("adventure").blurb}
        rune={ARTIFACTS.adventure.rune}
        relic={ARTIFACTS.adventure.relic}
        cover={ADVENTURE_COVER}
      />
    ),
  },
  {
    key: "adventure-pillars",
    head: "Adventure",
    render: () => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{PILLARS_PAGE.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.4cqmin]`}>{PILLARS_PAGE.heading}</h3>
        <ul className="mt-[3cqmin] grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-[1.6cqmin]">
          {MEDIA.pillars.map((p) => (
            <li key={p.id} className="relative min-h-0 overflow-hidden rounded-[1cqmin] ring-1 ring-ember/25">
              <Image
                {...imageProps(p, { fill: true, transformations: ["c_fill,g_auto,ar_2:3"] })}
                alt={p.alt}
                sizes="(min-width: 900px) 15vw, 33vw"
                className="object-cover"
              />
              <div className="from-void/90 absolute inset-0 bg-linear-to-t via-transparent to-transparent" />
              <p className="font-script text-parchment absolute inset-x-0 bottom-[1.2cqmin] px-[1cqmin] text-center text-[clamp(0.7rem,2.4cqmin,1rem)] leading-tight italic">
                {p.title}
              </p>
            </li>
          ))}
        </ul>
      </div>
    ),
  },
  {
    key: "adventure-hozugawa",
    head: "Adventure",
    render: () => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{HOZUGAWA.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.4cqmin]`}>{HOZUGAWA.heading}</h3>
        <div className="mt-[3cqmin] flex min-h-0 flex-1 flex-col">
          <Reel publicId={MEDIA.reelStory.video} label={MEDIA.reelStory.alt} />
        </div>
        <blockquote className={`${BODY} mt-[3cqmin]`}>{HOZUGAWA.quote}</blockquote>
        <p className={`${EYEBROW} text-ember/60 mt-[1.6cqmin]`}>— {HOZUGAWA.attribution}</p>
      </div>
    ),
  },
  {
    key: "adventure-rapids",
    head: "Adventure",
    render: () => (
      <div className="flex h-full flex-col">
        <div className="flex min-h-0 flex-1 flex-col">
          <Reel publicId={MEDIA.splashReel.video} label={MEDIA.splashReel.alt} />
        </div>
        <p className={`${EYEBROW} mt-[3.4cqmin]`}>{RAPIDS.eyebrow}</p>
        <p className="font-display text-ember-glow mt-[1.6cqmin] text-[clamp(0.95rem,3.4cqmin,1.4rem)] leading-[1.5]">
          {RAPIDS.lines.join(" ")}
        </p>
      </div>
    ),
  },
  {
    key: "adventure-ikoma",
    head: "Adventure",
    render: () => (
      <div className="flex h-full flex-col">
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-[2cqmin]">
          <Photo asset={MEDIA.travel.ikoma} sizes={HALF_SIZES} crop="c_fill,g_auto,ar_4:5" className={`${PLATE} h-full`} />
          <Photo asset={MEDIA.travel.osakaCollage} sizes={HALF_SIZES} crop="c_fill,g_auto,ar_4:5" className={`${PLATE} h-full`} />
        </div>
        <p className={`${EYEBROW} mt-[3cqmin]`}>{IKOMA.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{IKOMA.heading}</h3>
        <p className={`${BODY} mt-[1.6cqmin]`}>{IKOMA.body}</p>
      </div>
    ),
  },
  {
    key: "adventure-nepal",
    head: "Adventure",
    render: () => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{NEPAL.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{NEPAL.heading}</h3>
        <p className={`${BODY} mt-[1.6cqmin]`}>{NEPAL.body}</p>
        <Photo asset={MEDIA.travel.nepaliScrapbook} className={`${PLATE} mt-[3cqmin] -rotate-1`} />
      </div>
    ),
  },

  /* ============================ III · ART ============================ */
  {
    key: "art-title",
    anchor: "art",
    render: () => (
      <ChapterTitle
        numeral="III"
        title="Art"
        blurb={chapter("art").blurb}
        rune={ARTIFACTS.art.rune}
        relic={ARTIFACTS.art.relic}
        cover={MEDIA.collage.indra}
      />
    ),
  },
  ...[
    [MEDIA.collage.torii, MEDIA.collage.still, MEDIA.collage.joso, MEDIA.collage.indra],
    [MEDIA.collage.bikeShadow, MEDIA.collage.osakaSky, MEDIA.collage.lotus, MEDIA.collage.gadotpwal],
  ].map(
    (plates, n): PageDef => ({
      key: `art-collage-${n}`,
      head: "Art",
      render: () => (
        <div className="flex h-full flex-col">
          <p className={EYEBROW}>{COLLAGE_PAGES[n]!.eyebrow}</p>
          <h3 className={`${HEADING} mt-[1.2cqmin]`}>{COLLAGE_PAGES[n]!.heading}</h3>
          <div className="mt-[3cqmin] grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-[2cqmin]">
            {plates.map((p, i) => (
              <Photo
                key={p.src}
                asset={p}
                sizes={HALF_SIZES}
                className={`${PLATE} h-full ${i % 3 === 0 ? "rotate-[0.6deg]" : "-rotate-[0.8deg]"}`}
              />
            ))}
          </div>
        </div>
      ),
    }),
  ),
  {
    key: "art-proverbs",
    head: "Art",
    render: () => (
      <div lang="my" className="flex h-full flex-col items-center justify-center text-center">
        <p lang="en" className={EYEBROW}>{PROVERBS_PAGE.eyebrow}</p>
        <Rule />
        {PROVERBS_PAGE.centre.map((p) => (
          <p
            key={p}
            className="text-ember-glow text-glow-ember mt-[1.4cqmin] text-[clamp(1.1rem,5cqmin,2.1rem)] leading-[1.6]"
            style={{ fontFamily: BURMESE_FONT, fontWeight: BURMESE_FONT_WEIGHT }}
          >
            {p}
          </p>
        ))}
        <Rule />
        <ul className="space-y-[1.4cqmin]">
          {PROVERBS_PAGE.cast.map((p) => (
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
    render: () => (
      <ChapterTitle
        numeral="IV"
        title="Tech"
        blurb={chapter("tech").blurb}
        rune={ARTIFACTS.tech.rune}
        relic={ARTIFACTS.tech.relic}
        cover={MEDIA.pillars[5]}
      />
    ),
  },
  {
    key: "tech-portal",
    head: "Tech",
    render: () => (
      <div className="flex h-full flex-col items-center text-center">
        <p className={EYEBROW}>{TECH_PAGE.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.4cqmin]`}>{TECH_PAGE.heading}</h3>
        <p className={`${BODY} mt-[2cqmin] max-w-[90%]`}>{TECH_PAGE.body}</p>
        <a
          href={DEVELOPER_PORTAL.href}
          target="_blank"
          rel="noopener noreferrer"
          className="group mt-[3cqmin] flex min-h-0 w-[58%] flex-1 flex-col items-center"
        >
          <div className="from-electric-glow via-electric to-electric-deep shadow-electric relative min-h-0 w-full flex-1 overflow-hidden rounded-t-[30cqmin] rounded-b-[8cqmin] bg-linear-to-b p-[0.6cqmin]">
            <div className="relative h-full w-full overflow-hidden rounded-t-[30cqmin] rounded-b-[7.4cqmin]">
              <Image
                {...imageProps(MEDIA.portal, { fill: true })}
                alt={MEDIA.portal.alt}
                sizes={HALF_SIZES}
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
          </div>
          <span className="font-epic text-electric-glow mt-[2.4cqmin] text-[clamp(0.55rem,1.9cqmin,0.74rem)] tracking-[0.26em] uppercase">
            {TECH_PAGE.cta} ↗<span className="sr-only"> (opens in a new tab)</span>
          </span>
        </a>
        <ul className="mt-[3cqmin] flex flex-wrap justify-center gap-x-[3cqmin] gap-y-[1cqmin]">
          {MANIFESTO.practices.map((p) => (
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
    render: () => (
      <ChapterTitle
        numeral="V"
        title="Fortune"
        blurb={chapter("fortune").blurb}
        rune={ARTIFACTS.fortune.rune}
        relic={ARTIFACTS.fortune.relic}
        cover={FORTUNE_COVER}
        extra={
          <p lang="my" className={`${MYANMAR} mt-[1cqmin]`}>
            {FORTUNE_TITLE.my} · {FORTUNE_TITLE.blurbMy}
          </p>
        }
      />
    ),
  },
  {
    key: "fortune-philosophy",
    head: "Fortune",
    render: () => (
      <div className="flex h-full flex-col">
        <Photo asset={PHILOSOPHY.image} />
        <p className={`${EYEBROW} mt-[3cqmin]`}>{PHILOSOPHY.label.en}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{PHILOSOPHY.heading.en}</h3>
        <p className={`${BODY} mt-[1.6cqmin]`}>{PHILOSOPHY.body.en}</p>
      </div>
    ),
  },
  {
    key: "fortune-philosophy-my",
    head: "ကံကြမ္မာ",
    render: () => (
      <div lang="my" className="flex h-full flex-col justify-center">
        <p className={`${MYANMAR} text-ember`}>{PHILOSOPHY.label.my}</p>
        <h3 className="font-myanmar text-parchment mt-[1.6cqmin] text-[clamp(1rem,4cqmin,1.6rem)] leading-[1.7]">
          {PHILOSOPHY.heading.my}
        </h3>
        <Rule />
        <p className={MYANMAR}>{PHILOSOPHY.body.my}</p>
      </div>
    ),
  },
  {
    key: "fortune-tarot",
    head: "Fortune",
    render: () => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{TAROT.eyebrow}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{TAROT.heading}</h3>
        <p className={`${BODY} mt-[1.6cqmin]`}>{TAROT.body}</p>
        <div className="mt-[3cqmin] grid min-h-0 flex-1 grid-cols-2 gap-[2cqmin]">
          <Photo asset={MEDIA.tarot.runic} sizes={HALF_SIZES} className={`${PLATE} h-full`} />
          <Photo asset={MEDIA.tarot.desk} sizes={HALF_SIZES} className={`${PLATE} h-full`} />
        </div>
      </div>
    ),
  },
  {
    key: "fortune-vedin",
    head: "Fortune · Vedin",
    render: () => (
      <div className="flex h-full flex-col">
        <p className={EYEBROW}>{VEDIN.label.en}</p>
        <h3 className={`${HEADING} mt-[1.2cqmin]`}>{VEDIN.heading.en}</h3>
        <a
          href={VEDIN.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${PLATE} mt-[2.4cqmin] block`}
          aria-label={`${VEDIN.showcase.alt} — open Vedin (new tab)`}
        >
          <Image
            src={VEDIN.showcase.src}
            alt={VEDIN.showcase.alt}
            fill
            sizes={PAGE_SIZES}
            className="object-cover object-top"
          />
        </a>
        <p className={`${BODY} mt-[2.4cqmin]`}>{VEDIN.body.en}</p>
        <a
          href={VEDIN.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-epic text-ember-glow text-glow-ember ring-ember/50 hover:bg-ember/10 mt-[2.4cqmin] self-start rounded-full px-[3.4cqmin] py-[1.4cqmin] text-[clamp(0.55rem,1.9cqmin,0.74rem)] tracking-[0.22em] uppercase ring-1 transition-colors"
        >
          {VEDIN.cta.en} ↗<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
    ),
  },
  {
    key: "fortune-vedin-my",
    head: "ကံကြမ္မာ · Vedin",
    render: () => (
      <div lang="my" className="flex h-full flex-col justify-center">
        <p className={`${MYANMAR} text-ember`}>{VEDIN.label.my}</p>
        <h3 className="font-myanmar text-parchment mt-[1.6cqmin] text-[clamp(1rem,4cqmin,1.6rem)] leading-[1.7]">
          {VEDIN.heading.my}
        </h3>
        <Rule />
        <p className={MYANMAR}>{VEDIN.body.my}</p>
        <a
          href={VEDIN.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-myanmar text-ember-glow ring-ember/50 hover:bg-ember/10 mt-[3cqmin] self-start rounded-full px-[3.4cqmin] py-[1.2cqmin] text-[clamp(0.75rem,2.4cqmin,0.95rem)] ring-1 transition-colors"
        >
          {VEDIN.cta.my} ↗
        </a>
      </div>
    ),
  },
  {
    key: "fortune-spread",
    head: "Fortune",
    render: () => (
      <div className="flex h-full flex-col">
        <Photo asset={MEDIA.tarot.spread} />
        <p className="font-display text-parchment mt-[3.4cqmin] text-center text-[clamp(1.2rem,5.4cqmin,2.3rem)] leading-[1.1]">
          {TAROT.spreadLine}
        </p>
        <p className={`${BODY} mt-[1.4cqmin] text-center`}>{TAROT.spreadSub}</p>
      </div>
    ),
  },
  {
    key: "fortune-verse",
    bleed: true,
    render: () => (
      <div className="absolute inset-0">
        <Image
          {...imageProps(SACRED_VERSE.backdrop, { fill: true })}
          alt=""
          sizes={PAGE_SIZES}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_50%,rgb(6_8_11/0.55),rgb(6_8_11/0.88))]" />
        <div className="absolute inset-[12cqmin] flex flex-col items-center justify-center text-center">
          <p className={EYEBROW}>The Sacred Verse</p>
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
    head: "Correspondence",
    anchor: "contact",
    render: () => (
      <div className="flex h-full flex-col justify-center">
        <p className={EYEBROW}>{CORRESPONDENCE.eyebrow}</p>
        <h2 className="font-epic text-parchment mt-[2cqmin] text-[clamp(1.6rem,8cqmin,3.4rem)] leading-none">
          Write to{" "}
          <span className="font-script text-ember-glow text-glow-ember italic">me</span>
        </h2>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="font-display text-parchment hover:text-ember-glow border-ember/40 mt-[5cqmin] self-start border-b pb-[1cqmin] text-[clamp(0.95rem,4.2cqmin,1.8rem)] break-all transition-colors"
        >
          {CONTACT_EMAIL}
        </a>
        {SOCIAL_LINKS.length > 0 ? (
          <>
            <p className={`${EYEBROW} text-ember/60 mt-[7cqmin]`}>{CORRESPONDENCE.waystones}</p>
            <ul className="mt-[2.4cqmin] space-y-[2cqmin]">
              {SOCIAL_LINKS.map((s) => (
                <li key={s.id}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-[2.4cqmin]"
                  >
                    <Rune name={s.rune} className="text-ember group-hover:text-ember-glow h-[5cqmin] w-[3cqmin] transition-colors" />
                    <span className="font-script text-parchment group-hover:text-ember-glow text-[clamp(1rem,3.8cqmin,1.5rem)] italic transition-colors">
                      {s.label}
                    </span>
                    <span className="font-epic text-ember/50 text-[clamp(0.5rem,1.7cqmin,0.66rem)] tracking-[0.2em] uppercase">
                      {s.runeName}
                    </span>
                    <span className="sr-only"> (opens in a new tab)</span>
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
    head: "Colophon",
    /* The global footer lives here now, and only here: the last page. */
    render: ({ goTo, pageOf }) => (
      <footer className="flex h-full flex-col">
        <p className="font-script text-parchment text-[clamp(1.1rem,4.6cqmin,1.9rem)] leading-[1.2] italic">
          {MANIFESTO.lineA};
          <br />
          <span className="text-ember-glow">{MANIFESTO.lineB}</span>
        </p>
        <Rule />
        <div className="grid grid-cols-2 gap-[4cqmin]">
          <nav aria-label="Index">
            <p className={EYEBROW}>{COLOPHON.index.en}</p>
            <p lang="my" className={`${MYANMAR} text-parchment/55`}>{COLOPHON.index.my}</p>
            <ul className="mt-[1.6cqmin] space-y-[1cqmin]">
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <button
                    type="button"
                    onClick={() => goTo(l.chapter)}
                    className="font-script text-parchment/85 hover:text-ember-glow text-[clamp(0.9rem,3cqmin,1.2rem)] italic transition-colors"
                  >
                    {l.label} <span className="font-epic text-ember/60 text-[0.7em] not-italic">{pageOf(l.chapter)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className={EYEBROW}>{COLOPHON.connect.en}</p>
            <p lang="my" className={`${MYANMAR} text-parchment/55`}>{COLOPHON.connect.my}</p>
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
                    <span className="sr-only"> (opens in a new tab)</span>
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
        <p className={`${BODY} mt-[4cqmin] text-[clamp(0.8rem,2.6cqmin,1.05rem)]`}>{COLOPHON.brandLine.en}</p>
        <p lang="my" className={`${MYANMAR} mt-[1cqmin]`}>{COLOPHON.brandLine.my}</p>
        <div className="mt-auto flex items-end justify-between gap-[3cqmin]">
          <p className="font-sans text-parchment/60 text-[clamp(0.52rem,1.8cqmin,0.7rem)] tracking-[0.04em]">
            © {COLOPHON.year} {BRAND.name}. All rights reserved.
          </p>
          <button
            type="button"
            onClick={() => goTo("cover")}
            className="font-epic text-ember hover:text-ember-glow ring-ember/40 shrink-0 rounded-full px-[2.4cqmin] py-[1cqmin] text-[clamp(0.5rem,1.7cqmin,0.66rem)] tracking-[0.18em] uppercase ring-1 transition-colors"
          >
            ↺ {COLOPHON.restart.en}
          </button>
        </div>
      </footer>
    ),
  },
];
