/**
 * ============================================================================
 *  HOME — src/app/page.tsx
 * ============================================================================
 *
 *  The whole site is one book (src/components/book/). Every route renders it;
 *  each only decides which page it opens on. Home opens on the title page,
 *  behind the closed-book intro.
 * ============================================================================
 */

import Book from "@/components/book/Book";
import BookIntro from "@/components/book/BookIntro";

export default function Home() {
  return (
    <>
      {/* The closed spellbook, once per session. Server-rendered on top of
          the open book so the page itself still paints underneath. */}
      <BookIntro />
      <Book start="cover" />
    </>
  );
}
