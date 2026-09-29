import type { Metadata, Viewport } from "next";
import { Playfair_Display, Inter, Cormorant_Garamond, Cinzel, Cinzel_Decorative } from "next/font/google";
import LanternCursor from "@/components/mystic/LanternCursor";
import { LANG_SCRIPT } from "@/i18n/script";
import { MEDIA, SITE_URL, toAbsoluteUrl } from "@/config/mediaControl";
import "./globals.css";

/* ---------------------------------------------------------------------------
 * FONTS — exposed as CSS variables consumed by @theme in globals.css
 * ------------------------------------------------------------------------ */

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

/* Used only for the signature slogan in StripeOctagon. Italic 300/400 is the
   elegant end of this family — the weights above it lose the calligraphic
   feel that makes the line read as a hand-set quotation. */
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  display: "swap",
  weight: ["300", "400", "500"],
  style: ["italic", "normal"],
});

/* Inscriptional Roman capitals — the carved-in-stone register: chapter
   titles, the Journal's headings, runes and waymarks. Self-hosted by
   next/font, which also emits size-adjusted fallback metrics, so the swap
   from the fallback face does not shift layout (CLS stays 0). */
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
});

/* Cinzel's grimoire cousin — the same Roman capitals, grown swashes and
   flourished serifs. Used ONLY for the title tooled into the spellbook's
   cover (BookIntro), so a single weight is loaded. */
const cinzelDecorative = Cinzel_Decorative({
  variable: "--font-cinzel-decorative",
  subsets: ["latin"],
  display: "swap",
  weight: ["700"],
});

/* ---------------------------------------------------------------------------
 * SEO + OPEN GRAPH
 * Every image below is pulled from the Media Control Room — never hardcoded.
 * ------------------------------------------------------------------------ */

const SITE_NAME = "Myo Thant Naing";
const SITE_TITLE = "A Mastery Journey of Myo Thant";
const SITE_DESCRIPTION =
  "The official website of Myo Thant Naing — a life told in photographs across four chapters: Adventure, Art, Tech and Fortune.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: SITE_TITLE,
    template: "%s | A Mastery Journey of Myo Thant",
  },
  description: SITE_DESCRIPTION,

  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,

  keywords: [
    "Myo Thant Naing",
    "official website",
    "photography",
    "adventure",
    "art",
    "software engineer",
    "astrology",
    "fortune",
  ],

  alternates: {
    canonical: "/",
  },

  /* ---------- Open Graph (Facebook, LinkedIn, WhatsApp, Telegram) ---------- */
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    locale: "en_US",
    images: [
      {
        url: toAbsoluteUrl(MEDIA.brand.openGraph.src),
        width: MEDIA.brand.openGraph.width,
        height: MEDIA.brand.openGraph.height,
        alt: MEDIA.brand.openGraph.alt,
      },
      {
        url: toAbsoluteUrl(MEDIA.brand.openGraphSquare.src),
        width: MEDIA.brand.openGraphSquare.width,
        height: MEDIA.brand.openGraphSquare.height,
        alt: MEDIA.brand.openGraphSquare.alt,
      },
    ],
  },

  /* ---------- Twitter / X ---------- */
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [toAbsoluteUrl(MEDIA.brand.openGraph.src)],
  },

  /* ---------- Crawling ---------- */
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

/* ---------------------------------------------------------------------------
 * VIEWPORT — themeColor is the void behind the book, so mobile browser chrome
 * blends into the page.
 * ------------------------------------------------------------------------ */

export const viewport: Viewport = {
  themeColor: "#06080B",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  /* Edge-to-edge on notched phones: full-bleed images and the 3D scenes run
     under the notch and home indicator like a native app. Without this every
     env(safe-area-inset-*) in the codebase silently resolves to 0 — text
     stays clear of the hardware via .container-premium and the fixed chrome. */
  viewportFit: "cover",
};

/* ---------------------------------------------------------------------------
 * STRUCTURED DATA — helps Google build a rich result for the name.
 * ------------------------------------------------------------------------ */

const personSchema = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: SITE_NAME,
  url: SITE_URL,
  image: toAbsoluteUrl(MEDIA.hero.portrait.src),
  jobTitle: "Software Engineer & Astrologer",
  description: SITE_DESCRIPTION,
};

/* ---------------------------------------------------------------------------
 * BOOK INTRO FLAG — keep the key in sync with BOOK_STORAGE_KEY in BookIntro.
 * ------------------------------------------------------------------------ */

const BOOK_SEEN_SCRIPT = `try{if(sessionStorage.getItem("mtn:book")==="open")document.documentElement.dataset.book="open"}catch(e){}`;

/* ---------------------------------------------------------------------------
 * ROOT LAYOUT
 * ------------------------------------------------------------------------ */

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      /* The book script below sets data-book on <html> before React hydrates,
         so the server and client attributes are allowed to differ. */
      suppressHydrationWarning
      className={`${playfair.variable} ${inter.variable} ${cormorant.variable} ${cinzel.variable} ${cinzelDecorative.variable} h-full antialiased`}
    >
      {/* Exactly one screen, never scrolling: the book turns pages instead. */}
      <body className="bg-void text-parchment h-dvh overflow-hidden font-sans">
        {/* Runs during parsing, before the book overlay below it is painted:
            once the book has been opened this session, it is hidden by CSS
            and never flashes. See BookIntro.tsx. */}
        <script dangerouslySetInnerHTML={{ __html: BOOK_SEEN_SCRIPT }} />
        {/* The reader's language (src/i18n/language.tsx), before paint. */}
        <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
        {/* Without JavaScript the book can never open — so do not show it. */}
        <noscript>
          <style>{`.book-intro{display:none!important}`}</style>
        </noscript>
        <script
          type="application/ld+json"
          /* Escape "<" so no value can ever close the <script> early. The
             schema is static today; this keeps it safe if it ever is not. */
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personSchema).replace(/</g, "\\u003c"),
          }}
        />

        {/* Keyboard users can jump the nav. Visible only on focus. */}
        <a
          href="#main"
          className="bg-accent text-primary sr-only rounded-full px-5 py-3 font-medium focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-100"
        >
          Skip to content
        </a>

        {/* No navbar and no footer: the book carries its own contents page,
            thumb index and colophon (src/components/book/). */}
        {children}

        {/* A lantern glow that trails the pointer. Mouse only; absent on
            touch and under prefers-reduced-motion. */}
        <LanternCursor />
      </body>
    </html>
  );
}
