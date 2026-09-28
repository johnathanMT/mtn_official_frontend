import type { Metadata } from "next";
import Book from "@/components/book/Book";
import { getChapter } from "@/config/navigation";

const CHAPTER = getChapter("/fortune")!;

export const metadata: Metadata = {
  title: "Fortune",
  description: CHAPTER.blurb,
  alternates: { canonical: "/fortune" },
  openGraph: {
    title: "Fortune | A Mastery Journey of Myo Thant",
    description: CHAPTER.blurb,
    url: "/fortune",
  },
};

/** The book, opened at this chapter. */
export default function FortunePage() {
  return <Book start="fortune" />;
}
