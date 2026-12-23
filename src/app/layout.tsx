import type { Metadata, Viewport } from "next";
import { DEFAULT_SITE_URL, SITE_NAME } from "@/lib/seo";
import "./globals.css";
import "./responsive.css";

export const metadata: Metadata = {
  metadataBase: new URL(DEFAULT_SITE_URL),
  title: {
    default: `${SITE_NAME} — AI "조용하다" 가전 소음 조건 대조 소음계`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "AI가 '조용하다'고 추천한 가전 답변에서 빠진 작동 모드(취침 vs 최대)와 데시벨(dB)을 GenRank.com 실시간 원문과 제조사 공식 스펙으로 대조하고 직접 들어 보는 웹 소음계.",
  applicationName: SITE_NAME,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f1e8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
