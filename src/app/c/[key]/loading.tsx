import { SiteHeader } from "@/components/SiteChrome";

export default function CategoryLoading() {
  return (
    <>
      <SiteHeader />
      <main className="desk-main" aria-busy="true">
        <div className="status-banner">
          <h1 className="status-banner-title">가전 부문별 GenRank 실시간 순위와 질문을 불러오는 중입니다…</h1>
        </div>
      </main>
    </>
  );
}
