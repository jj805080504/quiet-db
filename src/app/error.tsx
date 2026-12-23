"use client";

import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

function formatSafeKoreanError(raw?: string): string {
  if (!raw || /Server Components render|digest property|omitted in production/i.test(raw)) {
    return "GenRank.com API 응답이 일시적으로 지연되었거나 분당 요청 한도에 도달했습니다.";
  }
  return raw;
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <SiteHeader />
      <main className="desk-main">
        <section className="status-banner status-banner-danger" role="alert">
          <h1 className="status-banner-title">실시간 소음 데이터를 불러오지 못했습니다</h1>
          <p className="status-banner-body">{formatSafeKoreanError(error?.message)}</p>
          <p className="status-banner-body" style={{ marginTop: 6, color: "var(--ink-muted)" }}>
            잠시 후 다시 시도하시거나, GenRank.com 원문 페이지에서 최신 가전 순위를 직접 확인하실 수 있습니다.
          </p>
          <div className="status-banner-actions">
            <button type="button" className="btn-primary" style={{ flex: "0 0 auto" }} onClick={() => reset()}>
              다시 불러오기
            </button>
            <Link href="/" className="btn-secondary">
              소음계 홈으로
            </Link>
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              GenRank.com 바로가기 ↗
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
