import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
/** Vercel's comment toolbar is injected on preview deployments only. */
const isPreview = process.env.VERCEL_ENV === "preview";
const VERCEL_LIVE = isPreview ? " https://vercel.live" : "";

/**
 * CONTENT SECURITY POLICY
 *
 * Every page is statically rendered, so this is a static policy rather than
 * a per-request nonce — a nonce would force every route dynamic. There is no
 * user-generated content anywhere on the site, which is what makes
 * 'unsafe-inline' for scripts an acceptable trade here (Next's hydration
 * payload is inline). Everything else is locked to this origin + Cloudinary.
 *
 *   'wasm-unsafe-eval'  Draco (public/draco/) and meshopt decoders compile
 *                       WebAssembly. This does NOT permit eval() of JS.
 *   worker-src blob:    DRACOLoader spins its decoder up in a Blob worker.
 *   res.cloudinary.com  photographs, reels and GLB models.
 *
 * Adding a third-party embed (YouTube, Instagram, analytics) means adding
 * its origin to the matching directive here, or the browser blocks it.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}${VERCEL_LIVE}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "media-src 'self' blob: https://res.cloudinary.com",
  "font-src 'self'",
  `connect-src 'self' blob: data: https://res.cloudinary.com${isDev ? " ws:" : ""}${VERCEL_LIVE}`,
  "worker-src 'self' blob:",
  `frame-src ${isPreview ? "https://vercel.live" : "'none'"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
  /* Two years, subdomains, preload-eligible. Only sent over HTTPS by browsers
     anyway, so it is harmless on localhost. */
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  /* Legacy twin of frame-ancestors 'none' for browsers that predate CSP2. */
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

/**
 * public/ files are served with `max-age=0, must-revalidate` by default.
 * The figure models live under a versioned folder (models/figures/v1/)
 * precisely so they can be cached forever: re-export into v2/ rather than
 * overwriting.
 */
const IMMUTABLE = "public, max-age=31536000, immutable";

const nextConfig: NextConfig = {
  poweredByHeader: false,

  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        source: "/models/:path*",
        headers: [{ key: "Cache-Control", value: IMMUTABLE }],
      },
      {
        /* Desk, leather and paper scans — versioned (textures/v1/) the same
           way as the models, so they can be cached forever. */
        source: "/textures/:path*",
        headers: [{ key: "Cache-Control", value: IMMUTABLE }],
      },
      {
        /* The decoder is pinned by filename, not hash, so a month rather
           than forever — long enough to never re-download on a revisit. */
        source: "/draco/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },

  images: {
    /**
     * Cloudinary does the resizing and format negotiation, not Vercel.
     * See src/config/imageLoader.ts for why this is a loaderFile rather than
     * a per-image `loader` prop.
     *
     * Note: with a custom loader, `remotePatterns` and `formats` are not
     * consulted — the URL the loader returns is used verbatim.
     */
    loader: "custom",
    loaderFile: "./src/config/imageLoader.ts",

    /**
     * Next 16 defaults images.qualities to [75] and warns on every render for
     * anything else. NameHero passes quality={82} to its LCP plate, so that
     * warning fired on every page load in development. Declare the values the
     * codebase actually uses.
     */
    qualities: [75, 82],
  },

  /** Talks to the C# .NET backend on Render. */
  env: {
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001",
  },

  /** R3F / drei ship ESM that Next should compile rather than externalise. */
  transpilePackages: ["three", "@react-three/fiber", "@react-three/drei"],

  /**
   * The parent Desktop folder has its own package-lock from an accidental
   * npm install. Pin Turbopack to this app so it does not walk up and ignore
   * the frontend lockfile.
   */
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
