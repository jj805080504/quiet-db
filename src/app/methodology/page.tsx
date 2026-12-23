import Link from "next/link";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { APPLIANCE_CATALOG } from "@/lib/appliances";
import { formatWeekLabel } from "@/lib/genrank";
import { buildPageMetadata } from "@/lib/seo";
import { buildMethodologyData } from "@/lib/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "측정·검증 근거 — GenRank API v2 연동 · 음향 공식 · 제조사 출처",
  description:
    "조용하다, 몇 dB?가 GenRank.com API v2 7개 경로에서 49개 가전 질문·303편 실시간 AI 답변을 추출하는 규칙, 야간 법정 기준 40dB(A), +10dB 청감 2배 계산식, 브라우저 청음·마이크 한계와 제조사 공식 스펙 출처를 투명하게 공개합니다.",
  path: "/methodology",
  ogTitle: "측정·검증 근거",
  ogSub: "GenRank API v2 실시간 연동 · 청감 배수 계산 · 제조사 미표기 분리 원칙",
  ogBadge: "음향 검증 투명성 보고서",
});

export default async function MethodologyPage() {
  const info = await buildMethodologyData();

  return (
    <>
      <SiteHeader currentPath="/methodology" />
      <main className="desk-main">
        <header className="desk-masthead">
          <div className="masthead-eyebrow">
            <span className="mono">{formatWeekLabel(info.run.week_start)}</span>
            <span className="source-chip">
              GenRank 한국어 전체 부문 {info.totalKoCategories}개 연동 확인
            </span>
          </div>
          <h1 className="desk-title">측정·검증 근거와 음향 한계 고지</h1>
          <p className="desk-lead">
            추정치를 공식 스펙처럼 꾸미지 않고, 브라우저 마이크와 스피커의 물리적 한계를 숨기지 않는 것이 이 도구의
            제1원칙입니다.
          </p>
        </header>

        <section className="ledger-section" style={{ marginTop: 18 }}>
          <p className="section-kicker">01 · GENRANK API v2 LIVE ARCHITECTURE (7 ENDPOINTS)</p>
          <h2 className="section-heading">서버 전용 GenRank API v2 7개 경로 & 주간 캐시 전략</h2>
          <div className="audit-ledger-box">
            <div className="ledger-row">
              <span className="ledger-row-title">1. /api/v2/runs?language=ko</span>
              <span className="ledger-row-metric">active run: {info.run.week_start}</span>
              <span className="ledger-row-sub">15분 TTL로 최신 completed 주차를 확인하고, 새 일요일 측정 감지 시 캐시를 자동 무효화합니다.</span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">2. /api/v2/categories?language=ko</span>
              <span className="ledger-row-metric">{info.totalKoCategories}개 부문</span>
              <span className="ledger-row-sub">한국어 전체 부문 메타를 조회합니다.</span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">3~4. /categories/{"{key}"}/rankings · /questions</span>
              <span className="ledger-row-metric">4개 가전 부문</span>
              <span className="ledger-row-sub">공기·냉방, 주방 소형, 대형 가전, 청소기 부문 순위와 49개 질문 목록을 조회합니다.</span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">5. /api/v2/questions/results?language=ko&amp;slugs=...</span>
              <span className="ledger-row-metric">{info.stats.totalQuestions}개 질문 · {info.stats.totalAnswers}편</span>
              <span className="ledger-row-sub">벌크 엔드포인트 5회 호출로 4개 가전 부문 전체 49개 질문·{info.stats.totalAnswers}편 답변 원문(response_text)과 {info.stats.distinctEntityCount}개 제품/브랜드를 전수 점검합니다.</span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">6. /questions/{"{slug}"}/results?language=ko</span>
              <span className="ledger-row-metric">49개 질문 개별 상세 (/q/[slug])</span>
              <span className="ledger-row-sub">질문별 페이지에서 AI 모델별 전체 원문 인용구와 추출 dB 수치를 대조합니다.</span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">7. /entities/{"{id}"}/overview?language=ko</span>
              <span className="ledger-row-metric">14개 가전 정밀 페이지 (/p/[slug])</span>
              <span className="ledger-row-sub">제품별 4주 포함률과 AI 인용 출처 도메인을 상세 페이지(/p/[slug])에 연결합니다.</span>
            </div>
          </div>
        </section>

        <section className="ledger-section">
          <p className="section-kicker">02 · STATUTORY NIGHTTIME LINE &amp; PSYCHOACOUSTICS</p>
          <h2 className="section-heading">한국 법정 야간 소음 기준선(40 dB)과 브라우저 청음·마이크 한계</h2>
          <div className="audit-ledger-box">
            <div className="ledger-row">
              <span className="ledger-row-title">야간 법정 기준선 40 dB(A) (참고 기준)</span>
              <span className="ledger-row-metric">22:00~06:00 · 40 dB(A)</span>
              <span className="ledger-row-sub">
                국가법령정보센터 「공동주택 층간소음의 범위와 기준에 관한 규칙」 제3조·별표(2023.1 개정)의 야간 공기전달 소음 5분 등가소음도 40 dB(A)와 「환경정책기본법 시행령」 별표 1 전용주거지역 야간 40 dB(A)를 객관적 야간 참고선으로 계기판에 표시합니다(가전 단품 법적 규제치가 아닌 야간 주거 환경 참고선임을 명시).
              </span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">청감 크기 배수 계산식 (검증된 공식 수치 간 대조만 계산)</span>
              <span className="ledger-row-metric">2^((max - low) / 10)</span>
              <span className="ledger-row-sub">
                음향학의 +10 dB ≈ 청감 크기 2배 근사식을 적용해 모델마다 정확한 배수(예: 26→49.1dB = 약 5.0배,
                33.4→61.0dB = 약 6.8배)를 계산합니다. 최대 dB가 미표기인 모델은 배수를 임의로 만들지 않습니다.
              </span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">Web Audio 상대 청음 합성 (압축기 미사용 · 안전 상한 0.42)</span>
              <span className="ledger-row-metric">10^((low - max) / 20)</span>
              <span className="ledger-row-sub">
                최대 모드를 안전 음량 상한(0.42)에 고정하고 취침 모드를 진폭비만큼 낮춰 클리핑·자동압축이 격차를
                축소하지 않게 설계했습니다. 실제 제품의 절대 음압(SPL)이나 고유 음색과는 다릅니다.
              </span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">마이크 내 방 상대 레벨 측정 (0바이트 전송)</span>
              <span className="ledger-row-metric">로컬 전용 · 비교정</span>
              <span className="ledger-row-sub">
                getUserMedia 요청 시 echoCancellation/noiseSuppression/autoGainControl을 모두 false로 요청하지만,
                OS·브라우저가 자체 보정을 적용할 수 있어 교정 SPL이 아닌 “상대 레벨 추정치”로만 표기합니다.
              </span>
            </div>
          </div>
        </section>

        <section className="ledger-section">
          <p className="section-kicker">03 · VERIFIED SPEC REGISTRY</p>
          <h2 className="section-heading">점검 가전 14종 제조사 공식 스펙 대조표</h2>
          <p className="section-desc">
            제조사 공식 사양표에 최대 dB가 없는 8종은 임의 추정 대신 “공식 미표기 · 판정 불가”로 분리했습니다.
          </p>
          <ul className="list-ledger">
            {APPLIANCE_CATALOG.map((spec) => (
              <li key={spec.slug} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/p/${spec.slug}`} className="list-item-link">
                    {spec.name}
                  </Link>
                  <div className="list-item-meta">
                    최저 <span className="mono">{spec.minDb !== null ? `${spec.minDb}dB` : "미표기"}</span> · 최대{" "}
                    <span className="mono">{spec.maxDb !== null ? `${spec.maxDb}dB` : "공식 미표기"}</span> ·{" "}
                    {spec.specSourceName}
                  </div>
                </div>
                <div className="list-item-right">
                  <a href={spec.specSourceUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                    출처 ↗
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="ledger-section">
          <p className="section-kicker">04 · QA & EDGE STATE REPRO</p>
          <h2 className="section-heading">빈 화면 · 지연 · 오류 복구 상태 확인 링크</h2>
          <div className="status-banner-actions">
            <Link href="/?state=empty" className="btn-secondary">
              빈 데이터 화면 (?state=empty)
            </Link>
            <Link href="/?state=slow" className="btn-secondary">
              응답 지연 배너 (?state=slow)
            </Link>
            <Link href="/?state=error" className="btn-secondary">
              오류 복구 화면 (?state=error)
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter weekStart={info.run.week_start} />
    </>
  );
}
