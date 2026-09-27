/**
 * Refuses self-identified AI crawlers before any page, image or 3D model is
 * served. See src/config/bots.ts for the list and its limits.
 *
 * robots.txt stays reachable to everyone, so a well-behaved bot can still
 * read that it is not welcome instead of just seeing errors.
 */

import { NextResponse, type NextRequest } from "next/server";
import { isAiCrawler } from "@/config/bots";

export function proxy(request: NextRequest) {
  if (isAiCrawler(request.headers.get("user-agent"))) {
    return new NextResponse("Automated AI crawling is not permitted.", {
      status: 403,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noai, noimageai" },
    });
  }
  return NextResponse.next();
}

export const config = {
  /* Skip Next's own static chunks — they are useless to a scraper without a
     page, and skipping them keeps the proxy off the hot path. */
  matcher: ["/((?!_next/static|_next/image|robots.txt|favicon.ico).*)"],
};
