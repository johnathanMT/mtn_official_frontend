import type { MetadataRoute } from "next";

/** Public sitemap origin. Matches the live www host. */
const ORIGIN = "https://www.myothantnaing.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-09-25");

  return [
    {
      url: `${ORIGIN}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${ORIGIN}/about`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${ORIGIN}/adventure`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${ORIGIN}/art`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${ORIGIN}/tech`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${ORIGIN}/fortune`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${ORIGIN}/contact`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.7,
    },
  ];
}
