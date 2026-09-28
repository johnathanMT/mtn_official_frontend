import type { Metadata } from "next";
import Book from "@/components/book/Book";
import { getChapter } from "@/config/navigation";

const CHAPTER = getChapter("/tech")!;

export const metadata: Metadata = {
  title: "Tech",
  description: CHAPTER.blurb,
  alternates: { canonical: "/tech" },
  openGraph: {
    title: "Tech | A Mastery Journey of Myo Thant",
    description: CHAPTER.blurb,
    url: "/tech",
  },
};

/** The book, opened at this chapter. */
export default function TechPage() {
  return <Book start="tech" />;
}
