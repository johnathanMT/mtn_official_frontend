/**
 * Chapter routes: About, Adventure, Art, Tech, Fortune.
 *
 * Each renders the same book, opened at its chapter. The global footer is no
 * longer a layout concern — it is the book's last page (the colophon).
 */

export default function ChaptersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
