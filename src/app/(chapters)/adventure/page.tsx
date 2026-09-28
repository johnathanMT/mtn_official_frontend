import type { Metadata } from "next";
import Book from "@/components/book/Book";
import { getChapter } from "@/config/navigation";

const CHAPTER = getChapter("/adventure")!;

export const metadata: Metadata = {
  title: "Adventure",
  description: CHAPTER.blurb,
  alternates: { canonical: "/adventure" },
  openGraph: {
    title: "Adventure | A Mastery Journey of Myo Thant",
    description: CHAPTER.blurb,
    url: "/adventure",
  },
};

/** The book, opened at this chapter. */
export default function AdventurePage() {
  return <Book start="adventure" />;
}
