import Link from "next/link";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { SplMeterStudio } from "@/components/SplMeterStudio";
import { StatusBanner } from "@/components/StatusBanners";
import { formatNextRunCountdown, formatWeekLabel, genrankCategoryUrl, genrankQuestionUrl } from "@/lib/genrank";
import { buildPageMetadata } from "@/lib/seo";
import { buildHomeAuditData } from "@/lib/service";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({
    title: "조용하다, 몇 dB? — AI 가전 소음 답변 조건 대조 소음계",
    description:
      "GenRank.com 실시간 한국어 AI 가전 답변을 점검해 '조용하다' 주장에서 빠진 dB 수치와 취침·최대 가동 격차를 아날로그 소음계 바늘과 상대 청음으로 확인하세요.",
    path: "/",
    ogTitle: "조용하다, 몇 dB?",
    ogSub: "AI가 '조용하다'고 한 가전 답변, 실제 가동 소음과 아날로그 소음계로 대조",
    ogBadge: "GenRank 실시간 가전 소음 대조",
    ogAiDb: "숫자 없음",
    ogMaxDb: "49~72 dB",
  });
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ state?: string; p?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const demoState = sp.state;

  if (demoState === "error") {
    throw new Error("시연용 오류 상태(?state=error): GenRank.com API 응답이 지연되거나 한도에 도달했을 때 표시되는 복구 화면입니다.");
  }

  const data = await buildHomeAuditData();
  const initialSlug = typeof sp.p === "string" ? sp.p : undefined;

  const isEmptyDemo = demoState === "empty";
  const isSlowDemo = demoState === "slow";

  return (
    <>
      <SiteHeader currentPath="/" />
      <main className="desk-main">
        {/* Compact Factual Masthead */}
        <header className="desk-masthead">
          <div className="masthead-eyebrow">
            <span className="mono">{formatWeekLabel(data.weekStart)}</span>
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noopener noreferrer"
              className="source-chip"
            >
              <span>출처: GenRank.com</span>
              <span style={{ whiteSpace: "nowrap" }}>· {formatNextRunCountdown(data.weekStart)} ↗</span>
            </a>
          </div>
          <h1 className="desk-title">AI가 “조용하다”고 한 가전, 몇 dB 조건일까?</h1>
          <p className="desk-lead">
            이번 주 GenRank 가전 질문 {data.stats.totalQuestions}개·실시간 AI 답변{" "}
            <strong className="mono">{data.stats.totalAnswers}편</strong> 중 “조용하다”고 답한{" "}
            <strong className="mono">{data.stats.quietClaimAnswers}편</strong> 가운데{" "}
            <strong className="mono">
              {data.stats.noNumberQuietAnswers}편({data.stats.noNumberQuietPct}%)
            </strong>
            에는 데시벨 숫자가 없고, 숫자가 나온{" "}
            <strong className="mono">{data.stats.totalDbMentions}건</strong> 중{" "}
            <strong className="mono">
              {data.stats.lowModeDbMentions}건({data.stats.lowModeDbMentionsPct}%)
            </strong>
            은 취침·최저 모드(≤38dB)였습니다.
          </p>
        </header>

        {/* Explicit Slow / Stale / Empty UI States */}
        {(data.stale || isSlowDemo) && (
          <StatusBanner
            kind="slow"
            title="데이터 응답 지연 안내 — 직전 주간 측정 캐시를 표시합니다"
            body="GenRank.com API 응답이 느리거나 분당 한도에 가까워 직전 성공 측정 데이터를 먼저 보여 드립니다. 측정 주와 원문 링크는 그대로 검증 가능합니다."
            retryHref="/"
          />
        )}

        {isEmptyDemo ? (
          <StatusBanner
            kind="empty"
            title="선택한 조건에 해당하는 가전 측정 기록이 없습니다"
            body="필터 조건이 너무 좁거나 이번 주 측정에서 해당 가전의 '조용하다' 주장이 수집되지 않았습니다. 전체 가전 시료로 돌아가거나 다른 카테고리를 확인하세요."
            showHomeLink
          />
        ) : (
          <SplMeterStudio
            appliances={data.appliances}
            weekStart={data.weekStart}
            initialSlug={initialSlug}
          />
        )}

        {/* Section 1: Strict Answer-level vs dB-mention-level Audit Ledger */}
        <section className="ledger-section" aria-labelledby="audit-summary-heading">
          <p className="section-kicker">LIVE GENRANK DENOMINATOR LEDGER · 분모·단위 분리 집계</p>
          <h2 id="audit-summary-heading" className="section-heading">
            이번 주 AI 가전 소음 답변 실측 장부 ({data.weekStart})
          </h2>
          <p className="section-desc">
            답변 편수와 dB 수치 언급 건수를 섞지 않고 실시간 GenRank.com API v2 원문 텍스트에서 매주 자동 집계합니다.
          </p>
          <div className="audit-ledger-box">
            <div className="ledger-row">
              <span className="ledger-row-title">점검한 가전 질문 · AI 답변 편수</span>
              <span className="ledger-row-metric">
                {data.stats.totalQuestions}개 질문 · {data.stats.totalAnswers}편
              </span>
              <span className="ledger-row-sub">
                공기청정기·창문형/이동식 에어컨·제습기·서큘레이터·음식물처리기·믹서기·식기세척기·로봇청소기
              </span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">“조용·저소음·정숙” 표현이 들어간 답변 (답변 단위)</span>
              <span className="ledger-row-metric">
                {data.stats.quietClaimAnswers} / {data.stats.totalAnswers}편 ({data.stats.quietClaimPct}%)
              </span>
              <span className="ledger-row-sub">전체 가전 추천 답변 절반 안팎이 소음 장점을 내세웁니다.</span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">조용하다고 답했지만 dB 숫자가 0개인 답변 (답변 단위)</span>
              <span className="ledger-row-metric" style={{ color: "var(--vermilion)" }}>
                {data.stats.noNumberQuietAnswers} / {data.stats.quietClaimAnswers}편 ({data.stats.noNumberQuietPct}%)
              </span>
              <span className="ledger-row-sub">
                이 답변들을 선택하면 위 소음계의 검은 AI 바늘이 0 핀에 멈추고 “숫자 없음” 도장이 찍힙니다.
              </span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">원문에 등장한 dB 수치 중 취침·최저 구간(≤38dB 또는 취침 문맥)</span>
              <span className="ledger-row-metric" style={{ color: "var(--amber)" }}>
                {data.stats.lowModeDbMentions} / {data.stats.totalDbMentions}건 ({data.stats.lowModeDbMentionsPct}%)
              </span>
              <span className="ledger-row-sub">
                dB 숫자가 하나라도 들어간 답변 {data.stats.answersWithAnyDb}편에서 추출한 개별 dB 수치 기준입니다.
              </span>
            </div>
            <div className="ledger-row">
              <span className="ledger-row-title">제조사 공식 사양표에 최대 가동 dB 자체가 미표기인 가전</span>
              <span className="ledger-row-metric" style={{ color: "var(--amber)" }}>
                {data.stats.unpublishedMaxProducts} / {data.appliances.length}종
              </span>
              <span className="ledger-row-sub">
                미표기 수치는 임의로 추정하지 않고 “판정 불가”로 분리해 판매처 문의 문구 복사를 제공합니다.
              </span>
            </div>
          </div>
        </section>

        {/* Section 2: Question-by-Question Audit Ledger */}
        <section className="ledger-section" aria-labelledby="questions-ledger-heading">
          <p className="section-kicker">QUESTION AUDIT TAPE · 질문별 원문 점검</p>
          <h2 id="questions-ledger-heading" className="section-heading">
            어떤 가전 질문에서 dB 조건이 가장 많이 빠질까?
          </h2>
          <p className="section-desc">
            질문을 누르면 AI 모델별 전체 원문 인용구와 추출된 dB 수치를 확인할 수 있습니다.
          </p>
          <ul className="list-ledger">
            {data.questions.map((q) => (
              <li key={q.slug} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/q/${q.slug}`} className="list-item-link">
                    {q.text}
                  </Link>
                  <div className="list-item-meta">
                    조용 언급 <span className="mono">{q.quietClaimAnswers}/{q.totalAnswers}편</span> · 숫자 없음{" "}
                    <span className="mono">{q.noNumberQuietAnswers}편</span>
                    {q.lowestDbCited !== null ? ` · 최저 인용 ${q.lowestDbCited} dB` : " · dB 수치 0건"}
                  </div>
                </div>
                <div className="list-item-right">
                  {q.noNumberQuietAnswers > 0 ? (
                    <span className="stamp-badge stamp-danger">숫자 없음 {q.noNumberQuietAnswers}편</span>
                  ) : q.lowestDbCited !== null && q.lowestDbCited <= 38 ? (
                    <span className="stamp-badge stamp-warn">최저 {q.lowestDbCited}dB 인용</span>
                  ) : (
                    <span className="stamp-badge">점검 완료</span>
                  )}
                  <a
                    href={genrankQuestionUrl(q.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary"
                  >
                    GenRank ↗
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Section 3: Category Directory */}
        <section className="ledger-section" aria-labelledby="categories-heading">
          <p className="section-kicker">CATEGORIES · 가전 부문별 순위 대조</p>
          <h2 id="categories-heading" className="section-heading">
            부문별 GenRank 상위 브랜드와 소음 조건 보기
          </h2>
          <ul className="list-ledger">
            {data.categories.map((c) => (
              <li key={c.config.key} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/c/${c.config.key}`} className="list-item-link">
                    {c.config.shortLabel} — {c.config.nameKo}
                  </Link>
                  <div className="list-item-meta">
                    {c.config.description} · 등록 브랜드 <span className="mono">{c.totalBrands}개</span> · 숫자 없음{" "}
                    <span className="mono">{c.noNumberQuietAnswers}편</span>
                  </div>
                </div>
                <div className="list-item-right">
                  <Link href={`/c/${c.config.key}`} className="btn-secondary">
                    부문 점검 →
                  </Link>
                  <a
                    href={genrankCategoryUrl(c.config.key)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary"
                  >
                    GenRank ↗
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter weekStart={data.weekStart} />
    </>
  );
}
