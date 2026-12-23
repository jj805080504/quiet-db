import type { MetadataRoute } from "next";
import { APPLIANCE_CATALOG, AUDITED_CATEGORIES, AUDITED_QUESTIONS } from "@/lib/appliances";
import { DEFAULT_SITE_URL } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const base: MetadataRoute.Sitemap = [
    { url: `${DEFAULT_SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${DEFAULT_SITE_URL}/check`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${DEFAULT_SITE_URL}/methodology`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];

  const productUrls: MetadataRoute.Sitemap = APPLIANCE_CATALOG.map((a) => ({
    url: `${DEFAULT_SITE_URL}/p/${a.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  const categoryUrls: MetadataRoute.Sitemap = AUDITED_CATEGORIES.map((c) => ({
    url: `${DEFAULT_SITE_URL}/c/${c.key}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const questionUrls: MetadataRoute.Sitemap = AUDITED_QUESTIONS.map((q) => ({
    url: `${DEFAULT_SITE_URL}/q/${q.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...base, ...productUrls, ...categoryUrls, ...questionUrls];
}
