import { SiteHeader } from "@/components/SiteChrome";

export default function QuestionLoading() {
  return (
    <>
      <SiteHeader />
      <main className="desk-main" aria-busy="true">
        <div className="status-banner">
          <h1 className="status-banner-title">GenRank 질문별 실시간 AI 답변 테이프를 불러오는 중입니다…</h1>
        </div>
      </main>
    </>
  );
}
