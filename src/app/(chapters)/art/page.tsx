import type { Metadata } from "next";
import Book from "@/components/book/Book";
import { getChapter } from "@/config/navigation";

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

/** The book, opened at this chapter. */
export default function ArtPage() {
  return <Book start="art" />;
}
