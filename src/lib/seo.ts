import type { Metadata } from "next";

export const SITE_NAME = "조용하다, 몇 dB?";
export const DEFAULT_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://quiet-db.vercel.app").replace(/\/+$/, "");

export function buildPageMetadata(input: {
  title: string;
  description: string;
  path: string;
  ogTitle: string;
  ogSub: string;
  ogBadge?: string;
  ogAiDb?: string;
  ogMaxDb?: string;
}): Metadata {
  const url = `${DEFAULT_SITE_URL}${input.path.startsWith("/") ? input.path : `/${input.path}`}`;
  const ogParams = new URLSearchParams({
    title: input.ogTitle,
    sub: input.ogSub,
    badge: input.ogBadge || "GenRank 실시간 소음 조건 대조",
  });
  if (input.ogAiDb) ogParams.set("ai", input.ogAiDb);
  if (input.ogMaxDb) ogParams.set("max", input.ogMaxDb);
  const ogImage = `${DEFAULT_SITE_URL}/api/og?${ogParams.toString()}`;

  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: url },
    openGraph: {
      title: input.title,
      description: input.description,
      url,
      siteName: SITE_NAME,
      locale: "ko_KR",
      type: "website",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${input.ogTitle} — ${SITE_NAME}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [ogImage],
    },
  };
}
