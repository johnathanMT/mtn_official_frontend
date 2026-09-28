import type { Metadata } from "next";
import ChapterHero from "@/components/chapter/ChapterHero";
import { MEDIA, getGallery } from "@/config/mediaControl";
import { chapterEyebrow, getChapter } from "@/config/navigation";

const CHAPTER = getChapter("/art")!;

export const metadata: Metadata = {
  title: "Art",
  description: CHAPTER.blurb,
  alternates: { canonical: "/art" },
  openGraph: {
    title: "Art | A Mastery Journey of Myo Thant",
    description: CHAPTER.blurb,
    url: "/art",
  },
};

export default function ArtPage() {
  const photos = getGallery("art");

  return (
    <main id="main">
      <ChapterHero
        eyebrow={chapterEyebrow("/art").en}
        title="Art"
        blurb={CHAPTER.blurb}
        cover={MEDIA.chapters.art}
      />

      {/* The old 3D coastline was removed in the spellbook overhaul. These
          pages are left blank on purpose, ready for the new chapter. */}
      <section
        aria-label="Blank pages"
        className="bg-void grain px-6 py-24 text-center sm:px-8 lg:py-32"
      >
        <p className="font-epic text-ember text-glow-ember text-[0.7rem] tracking-[0.32em] uppercase">
          Folio · Art
        </p>
        <p className="font-script text-parchment/80 mx-auto mt-6 max-w-xl text-[clamp(1.2rem,2vw,1.6rem)] leading-relaxed italic">
          The ink on these pages is still drying.
        </p>
      </section>
      {photos.length > 0 ? (
        <section className="bg-[#0d0725] px-6 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="mx-auto flex max-w-2xl flex-col gap-3">
            <p className="font-sans text-[0.58rem] tracking-[0.28em] text-white/25 uppercase">
              {photos.length} still{photos.length === 1 ? "" : "s"} wait in the
              archive
            </p>
          </div>
        </section>
      ) : null}
    </main>
  );
}
