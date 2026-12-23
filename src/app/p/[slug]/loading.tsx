import { SiteHeader } from "@/components/SiteChrome";

export default function ProductLoading() {
  return (
    <>
      <SiteHeader />
      <main className="desk-main" aria-busy="true">
        <div className="status-banner">
          <h1 className="status-banner-title">가전 정밀 판독표와 GenRank 엔티티 데이터를 불러오는 중입니다…</h1>
          <p className="status-banner-body">실시간 AI 답변 원문과 4주 포함률·인용 도메인을 대조하고 있습니다.</p>
        </div>
      </main>
    </>
  );
}
