import type { MetadataRoute } from "next";
import { AI_CRAWLER_AGENTS, AI_TRAINING_TOKENS } from "@/config/bots";
import { CANONICAL_ORIGIN } from "@/config/mediaControl";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      /* Search engines: welcome. */
      { userAgent: "*", allow: "/" },
      /* AI training and answer-engine crawlers: not welcome. */
      {
        userAgent: [...AI_CRAWLER_AGENTS, ...AI_TRAINING_TOKENS],
        disallow: "/",
      },
    ],
    sitemap: `${CANONICAL_ORIGIN}/sitemap.xml`,
    host: CANONICAL_ORIGIN,
  };
}
