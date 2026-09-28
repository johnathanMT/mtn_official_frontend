import type { Metadata } from "next";
import ChapterHero from "@/components/chapter/ChapterHero";
import DiscoverersJournal from "@/components/journal/DiscoverersJournal";
import { MEDIA } from "@/config/mediaControl";
import { chapterEyebrow, getChapter } from "@/config/navigation";

/* Route config lives in src/config/navigation.ts — label, blurb and cover
   image all resolve from there, so this file stays almost empty.

   Back-to-home and the footer are provided by src/app/(chapters)/layout.tsx. */
const CHAPTER = getChapter("/about")!;

export const metadata: Metadata = {
  title: "About me",
  description: CHAPTER.blurb,
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About me | A Mastery Journey of Myo Thant",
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

      {/* The biography, as a found manuscript. Every word lives in
          src/config/journal.ts — write your story there. */}
      <DiscoverersJournal />
    </main>
  );
}
