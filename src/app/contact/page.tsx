import type { Metadata } from "next";
import Book from "@/components/book/Book";

export const metadata: Metadata = {
  title: "Contact",
  description: "Correspondence for Myo Thant Naing.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact | A Mastery Journey of Myo Thant",
    description: "Correspondence for Myo Thant Naing.",
    url: "/contact",
  },
};

/** The book, opened at the correspondence page near the back. */
export default function ContactPage() {
  return <Book start="contact" />;
}
