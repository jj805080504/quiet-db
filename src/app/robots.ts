import type { MetadataRoute } from "next";
import { DEFAULT_SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${DEFAULT_SITE_URL}/sitemap.xml`,
  };
}
