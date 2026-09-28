import type { Metadata } from "next";
import Book from "@/components/book/Book";
import { getChapter } from "@/config/navigation";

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

/** The book, opened at this chapter. */
export default function AboutPage() {
  return <Book start="about" />;
}
