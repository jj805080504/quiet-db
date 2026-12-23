import type { Metadata } from "next";
import { ClipboardLogView } from "@/components/ClipboardLogView";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { formatNextRunCountdown, formatWeekLabel } from "@/lib/genrank";
import { buildPageMetadata } from "@/lib/seo";
import { buildHomeAuditData } from "@/lib/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "내 측정 기록지 — 매주 일요일 AI 소음 답변 변화 추적",
  description:
    "구매 후보 가전과 내 방 기준 추정치를 브라우저 기록지에 꽂아 두고, 매주 일요일 GenRank.com 새 측정에서 AI 답변에 실제 가동 dB가 붙었는지 자동 대조하세요.",
  path: "/check",
  ogTitle: "내 측정 기록지",
  ogSub: "꽂아 둔 구매 후보 가전의 주간 AI 소음 답변 변화 추적",
  ogBadge: "주간 재확인 클립보드",
});

export default async function CheckClipboardPage() {
  const data = await buildHomeAuditData();
  return (
    <>
      <SiteHeader currentPath="/check" />
      <main className="desk-main">
        <header className="desk-masthead">
          <div className="masthead-eyebrow">
            <span className="mono">{formatWeekLabel(data.weekStart)}</span>
            <span className="source-chip">{formatNextRunCountdown(data.weekStart)}</span>
          </div>
          <h1 className="desk-title">내 측정 기록지</h1>
          <p className="desk-lead">
            소음계에서 꽂아 둔 구매 후보 가전을 이번 주 GenRank.com 실시간 답변({data.weekStart})과 자동 대조합니다.
          </p>
        </header>

        <ClipboardLogView appliances={data.appliances} weekStart={data.weekStart} />
      </main>
      <SiteFooter weekStart={data.weekStart} />
    </>
  );
}
