import { SiteHeader } from "@/components/SiteChrome";

export default function Loading() {
  return (
    <>
      <SiteHeader />
      <main className="desk-main" aria-busy="true" aria-live="polite">
        <div className="status-banner">
          <h1 className="status-banner-title">GenRank.com 실시간 가전 답변과 소음 눈금을 불러오는 중입니다…</h1>
          <p className="status-banner-body">
            이번 주 한국어 AI 가전 답변 원문에서 “조용하다” 표현과 dB 수치를 실시간으로 추출하고 있습니다.
          </p>
        </div>
        <div className="meter-chassis" style={{ minHeight: 360, paddingBottom: 24 }}>
          <div className="dial-well" style={{ minHeight: 240, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span className="mono" style={{ color: "var(--ink-muted)", fontSize: "0.88rem" }}>
              CALIBRATING ANALOG SPL SCALE · LOADING GENRANK API v2…
            </span>
          </div>
        </div>
      </main>
    </>
  );
}
