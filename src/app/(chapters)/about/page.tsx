import type { Metadata } from "next";
import Link from "next/link";
import ChapterHero from "@/components/chapter/ChapterHero";
import { MEDIA } from "@/config/mediaControl";
import {
  NAV_LINKS,
  chapterEyebrow,
  getChapter,
  getChapterNumber,
} from "@/config/navigation";

/* Route config lives in src/config/navigation.ts — label, blurb and cover
   image all resolve from there, so this file stays almost empty.

   Back-to-home and the footer are provided by src/app/(chapters)/layout.tsx. */
const CHAPTER = getChapter("/about")!;

export const metadata: Metadata = {
  title: "About me",
  description: CHAPTER.blurb,
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About me | Myo Thant Naing",
    description: CHAPTER.blurb,
    url: "/about",
  },
};

export default function AboutPage() {
  return (
    <main id="main">
      <ChapterHero
        eyebrow={chapterEyebrow("/about").en}
        title="About me"
        blurb={CHAPTER.blurb}
        cover={MEDIA.chapters.about}
      />

      {/* Until the biography is written, the page is a table of contents:
          every word below comes from navigation.ts, so nothing here is
          placeholder copy a visitor could read as unfinished. */}
      <section
        aria-labelledby="chapters-heading"
        className="container-premium py-24 lg:py-36"
      >
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="bg-accent h-px w-8 sm:w-10" />
          <h2
            id="chapters-heading"
            className="text-ink-muted font-sans text-[0.62rem] font-semibold tracking-[0.3em] uppercase sm:text-xs"
          >
            The chapters
          </h2>
        </div>

        <ol className="border-hairline mt-12 border-t lg:mt-16">
          {NAV_LINKS.filter((l) => l.href !== "/about").map((link) => (
            <li key={link.href} className="border-hairline border-b">
              <Link
                href={link.href}
                className="group grid grid-cols-[3rem_1fr] items-baseline gap-x-4 gap-y-2 py-8 sm:grid-cols-[5rem_minmax(0,18rem)_1fr_auto] sm:gap-x-8 lg:py-10"
              >
                <span className="text-accent font-mono text-xs">
                  {getChapterNumber(link.href).en}
                </span>
                <span className="font-display text-ink text-3xl tracking-[-0.02em] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-2 lg:text-5xl">
                  {link.label}
                </span>
                <span className="text-ink-muted col-start-2 max-w-md text-sm leading-relaxed sm:col-start-auto sm:text-base">
                  {link.blurb}
                </span>
                <span
                  aria-hidden="true"
                  className="text-ink-muted group-hover:text-accent hidden transition-[color,transform] duration-500 group-hover:translate-x-1 sm:block"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
