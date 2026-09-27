import type { MetadataRoute } from "next";
import { AI_CRAWLER_AGENTS, AI_TRAINING_TOKENS } from "@/config/bots";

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
    sitemap: "https://www.myothantnaing.com/sitemap.xml",
  };
}
