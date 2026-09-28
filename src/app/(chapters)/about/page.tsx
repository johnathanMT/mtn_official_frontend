import type { Metadata } from "next";
import Book from "@/components/book/Book";
import { getChapter } from "@/config/navigation";

const CHAPTER = getChapter("/about")!;

export const metadata: Metadata = {
  title: "About the Author",
  description: CHAPTER.blurb,
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About the Author | A Mastery Journey of Myo Thant",
    description: CHAPTER.blurb,
    url: "/about",
  },
};

/** The book, opened at this chapter. */
export default function AboutPage() {
  return <Book start="about" />;
}
