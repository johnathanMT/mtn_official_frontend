/**
 * ============================================================================
 *  THE DISCOVERER'S JOURNAL — the About page, below its hero
 * ============================================================================
 *
 *  Five movements, read top to bottom like a found manuscript:
 *
 *    I    The inscription   a riddle in jade on the first page
 *    II   The folios        the story, one page per era (sealed until written)
 *    III  Waymarks          milestones on the road
 *    IV   Hidden artifacts  the four chapters, recast as relics
 *    V    Waystones         every way to reach you, engraved as runes
 *
 *  All words come from src/config/journal.ts and navigation.ts. A Server
 *  Component; the only client code is Materialize and ArtifactCard's lamp.
 * ============================================================================
 */

import type { ReactNode } from "react";
import ArtifactCard from "@/components/journal/ArtifactCard";
import Materialize from "@/components/mystic/Materialize";
import Rune from "@/components/mystic/Rune";
import RuneLinks from "@/components/mystic/RuneLinks";
import { ARTIFACTS, FOLIOS, INSCRIPTION, MILESTONES, type Folio } from "@/config/journal";
import { NAV_LINKS } from "@/config/navigation";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"] as const;

/* ---------------------------------------------------------------------------
 * SHARED PIECES
 * ------------------------------------------------------------------------ */

function MovementHeading({
  numeral,
  title,
  sub,
  id,
}: {
  numeral: string;
  title: string;
  sub?: string;
  id: string;
}) {
  return (
    <Materialize className="mb-14 flex flex-col items-center text-center lg:mb-20">
      <span className="font-epic text-ember/70 text-[0.62rem] tracking-[0.5em]">
        {numeral}
      </span>
      <h2
        id={id}
        className="font-epic text-parchment mt-4 text-[clamp(1.6rem,4vw,2.75rem)] font-normal tracking-[0.12em]"
      >
        {title}
      </h2>
      {sub ? (
        <p className="font-script text-parchment/55 mt-3 text-lg italic">{sub}</p>
      ) : null}
    </Materialize>
  );
}

/** A small carved divider: hairline · diamond · hairline. */
function Ornament() {
  return (
    <div aria-hidden="true" className="flex items-center justify-center gap-4 py-16 lg:py-20">
      <span className="to-ember/40 h-px w-16 bg-gradient-to-r from-transparent sm:w-28" />
      <span className="border-ember/60 size-2 rotate-45 border" />
      <span className="from-ember/40 h-px w-16 bg-gradient-to-r to-transparent sm:w-28" />
    </div>
  );
}

function Movement({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section aria-labelledby={label} className="container-premium py-24 lg:py-32">
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * II · A FOLIO
 * ------------------------------------------------------------------------ */

function FolioPage({ folio }: { folio: Folio }) {
  const sealed = folio.body.length === 0;

  return (
    <article className="grid gap-8 md:grid-cols-[11rem_1fr] md:gap-14">
      {/* Margin: folio number, place, era — like a scribe's marginalia. */}
      <Materialize className="md:pt-2 md:text-right">
        <p className="font-epic text-ember text-glow-ember text-5xl leading-none">
          {folio.numeral}
        </p>
        <p className="font-epic text-parchment/60 mt-4 text-[0.62rem] tracking-[0.28em] uppercase">
          {folio.place}
        </p>
        <p className="font-script text-parchment/40 mt-1 text-sm italic">{folio.era}</p>
      </Materialize>

      <Materialize delay={0.2}>
        <h3 className="font-epic text-parchment text-2xl tracking-[0.08em] sm:text-3xl">
          {folio.title}
        </h3>

        {sealed ? (
          <div className="border-parchment/10 mt-8 flex items-center gap-6 border-l pl-6">
            {/* The wax seal. It breathes — something is still inside. */}
            <span className="ember-breathe border-ember/50 bg-ember/10 text-ember flex size-14 shrink-0 items-center justify-center rounded-full border shadow-[0_0_24px_rgb(201_162_74/0.25)]">
              <Rune name="perthro" className="h-7 w-4" strokeWidth={1.8} />
            </span>
            <p className="font-script text-parchment/50 text-lg italic">
              This page is still being inked.
            </p>
          </div>
        ) : (
          <div className="font-script text-parchment/85 mt-8 max-w-2xl space-y-6 text-xl leading-[1.75]">
            {folio.body.map((paragraph, i) => (
              <p
                key={i}
                className={
                  i === 0
                    ? "first-letter:font-epic first-letter:text-ember first-letter:float-left first-letter:mt-1 first-letter:mr-3 first-letter:text-[3.6rem] first-letter:leading-[0.8]"
                    : undefined
                }
              >
                {paragraph}
              </p>
            ))}
          </div>
        )}
      </Materialize>
    </article>
  );
}

/* ---------------------------------------------------------------------------
 * THE JOURNAL
 * ------------------------------------------------------------------------ */

export default function DiscoverersJournal() {
  const chapters = NAV_LINKS.filter(
    (l): l is typeof l & { chapter: keyof typeof ARTIFACTS } => l.chapter !== "about",
  );

  return (
    <div className="bg-void grain relative isolate overflow-hidden">
      {/* Lamplight pooling from above, and the dark closing in at the edges. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[60rem] bg-[radial-gradient(ellipse_at_50%_0%,rgb(201_162_74/0.10),transparent_60%)]"
      />

      {/* ============ I · THE INSCRIPTION ============ */}
      <section aria-label="Inscription" className="container-premium pt-28 pb-8 lg:pt-40">
        <Materialize className="text-center">
          <p className="font-epic text-ember/70 text-[0.6rem] tracking-[0.5em] uppercase">
            Inscribed on the first page
          </p>
        </Materialize>
        <blockquote className="mx-auto mt-10 max-w-2xl text-center">
          {INSCRIPTION.map((line, i) => (
            <Materialize key={line} delay={0.3 + i * 0.45}>
              <p className="font-script text-jade-glow/90 text-glow-jade text-[clamp(1.35rem,3.2vw,2rem)] leading-[1.6] italic">
                {line}
              </p>
            </Materialize>
          ))}
        </blockquote>
      </section>

      <Ornament />

      {/* ============ II · THE FOLIOS ============ */}
      <Movement label="journal-heading">
        <MovementHeading
          id="journal-heading"
          numeral="I"
          title="The Discoverer's Journal"
          sub="Pages from the road, in the order they were lived."
        />
        <div className="mx-auto max-w-5xl space-y-24 lg:space-y-32">
          {FOLIOS.map((folio) => (
            <FolioPage key={folio.numeral} folio={folio} />
          ))}
        </div>
      </Movement>

      <Ornament />

      {/* ============ III · WAYMARKS ============ */}
      <Movement label="waymarks-heading">
        <MovementHeading id="waymarks-heading" numeral="II" title="Waymarks" sub="Stones set down where the road turned." />
        <ol className="relative mx-auto grid max-w-5xl gap-12 lg:grid-cols-4 lg:gap-8">
          {/* The road itself, running through every stone. */}
          <span
            aria-hidden="true"
            className="via-ember/30 absolute top-0 bottom-0 left-[0.3rem] w-px bg-gradient-to-b from-transparent to-transparent lg:top-[0.3rem] lg:right-0 lg:bottom-auto lg:left-0 lg:h-px lg:w-auto lg:bg-gradient-to-r"
          />
          {MILESTONES.map((m, i) => (
            <li key={m.title} className="relative pl-10 lg:pt-10 lg:pl-0">
              {/* The stone on the road. A sibling of Materialize, not a child:
                  Materialize's transform would make IT the containing block
                  and pin the dot onto the text instead of the road. */}
              <span
                aria-hidden="true"
                className="ember-breathe bg-ember-glow absolute top-1 left-0 size-2.5 rounded-full shadow-[0_0_14px_4px_rgb(240_201_106/0.45)] lg:top-0"
                style={{ animationDelay: `${i * 0.9}s` }}
              />
              <Materialize delay={i * 0.25}>
                <p className="font-epic text-ember text-[0.62rem] tracking-[0.34em] uppercase">
                  {m.year || "Unrecorded"}
                </p>
                <p className="font-epic text-parchment mt-3 text-xl tracking-[0.06em]">
                  {m.title}
                </p>
                {m.note ? (
                  <p className="font-script text-parchment/60 mt-2 text-lg italic">{m.note}</p>
                ) : null}
              </Materialize>
            </li>
          ))}
        </ol>
      </Movement>

      <Ornament />

      {/* ============ IV · HIDDEN ARTIFACTS ============ */}
      <Movement label="artifacts-heading">
        <MovementHeading
          id="artifacts-heading"
          numeral="III"
          title="Hidden Artifacts"
          sub="Four relics recovered along the way. Carry your light over them."
        />
        <ul className="bg-parchment/10 grid gap-px sm:grid-cols-2 lg:grid-cols-4">
          {chapters.map((link, i) => {
            const artifact = ARTIFACTS[link.chapter];
            return (
              <li key={link.href}>
                <Materialize delay={i * 0.2} className="h-full">
                  <ArtifactCard
                    href={link.href}
                    numeral={ROMAN[i] ?? String(i + 1)}
                    relic={artifact.relic}
                    chapter={link.label}
                    blurb={link.blurb}
                    rune={artifact.rune}
                    runeName={artifact.runeName}
                  />
                </Materialize>
              </li>
            );
          })}
        </ul>
      </Movement>

      <Ornament />

      {/* ============ V · WAYSTONES ============ */}
      <Movement label="waystones-heading">
        <MovementHeading
          id="waystones-heading"
          numeral="IV"
          title="Waystones"
          sub="Leave word at any of these. Every one is read."
        />
        <RuneLinks includeEmail />
      </Movement>
    </div>
  );
}
