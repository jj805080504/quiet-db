import Link from "next/link";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { SplMeterStudio } from "@/components/SplMeterStudio";
import { StatusBanner } from "@/components/StatusBanners";
import { STATUTORY_NOISE_REFS } from "@/lib/appliances";
import { formatNextRunCountdown, genrankCategoryUrl, genrankQuestionUrl } from "@/lib/genrank";
import { buildPageMetadata } from "@/lib/seo";
import { buildHomeAuditData } from "@/lib/service";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({
    title: "조용하다, 몇 dB? — 밤 11시 결제 직전 가전 소음 대조 소음계",
    description:
      "원룸 자취생과 아기 재우는 부모가 결제 직전 밤 11시 침대 옆에서 AI의 '조용하다' 가전 답변(49개 질문·303편)과 공동주택 야간 40dB(A) 기준을 아날로그 소음계와 목소리 마스킹으로 대조합니다.",
    path: "/",
    ogTitle: "조용하다, 몇 dB?",
    ogSub: "밤 11시 침대 옆 결제 직전 — 49개 질문·303편 AI 답변 vs 야간 40dB(A) 소음계 대조",
    ogBadge: "GenRank 49개 가전 질문 실시간 점검",
    ogAiDb: "77.8% 숫자 없음",
    ogMaxDb: "49~72 dB (야간선 초과)",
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
    throw new Error("GenRank.com API 응답이 일시적으로 지연되었거나 분당 요청 한도에 도달했습니다.");
  }

  const data = await buildHomeAuditData();
  const initialSlug = typeof sp.p === "string" ? sp.p : undefined;
  const isEmptyDemo = demoState === "empty";
  const isSlowDemo = demoState === "slow";

  const topSearchModel = data.modelBiasRows[0];
  const lowChatModel = data.modelBiasRows.find((m) => m.modelName.includes("GPT-6"));

  return (
    <>
      <SiteHeader currentPath="/" />
      <main className="desk-main">
        {/* Ultra-tight Persona & Moment Masthead — ZERO scroll blocker on 375px! */}
        <header className="desk-masthead">
          <div className="masthead-eyebrow">
            <span className="mono">밤 11시 결제 직전 · 침대 옆 1m 검증</span>
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noopener noreferrer"
              className="source-chip"
            >
              <span>출처: GenRank.com ({data.weekStart})</span>
              <span style={{ whiteSpace: "nowrap" }}>· {formatNextRunCountdown(data.weekStart)} ↗</span>
            </a>
          </div>
          <h1 className="desk-title">밤 11시, 내 침대 옆에서 켜고 잘 수 있을까?</h1>
          <p className="desk-lead">
            <strong>원룸 자취생·아기 재우는 부모</strong>가 결제 직전 AI의 “조용하다” 가전 답변과{" "}
            <a href={STATUTORY_NOISE_REFS.nightAirborneUrl} target="_blank" rel="noopener noreferrer">
              야간 참고선 40dB(A)
            </a>
            을 바로 비교해 듣는 소음계입니다.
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
            body="필터 조건이 너무 좁거나 이번 주 측정에서 해당 가전의 '조용하다' 주장이 수집되지 않았습니다. 전체 가전 시료로 돌아가거나 다른 부문을 확인하세요."
            showHomeLink
          />
        ) : (
          <SplMeterStudio
            appliances={data.appliances}
            weekStart={data.weekStart}
            initialSlug={initialSlug}
          />
        )}

        {/* Section 1: 49-Question / 303-Answer Corpus Ledger (Inline GenRank link on EVERY row!) */}
        <section className="ledger-section" aria-labelledby="audit-summary-heading">
          <p className="section-kicker">DISCOVERY 01 · 49개 가전 질문 · {data.stats.totalAnswers}편 전수 실측 ({data.weekStart})</p>
          <h2 id="audit-summary-heading" className="section-heading">
            데이터에서 찾은 4가지 사실 (분모·단위 분리 집계)
          </h2>
          <p className="section-desc">
            GenRank.com 4개 가전 부문 전체 질문 {data.stats.totalQuestions}개 · 실시간 AI 답변{" "}
            <strong className="mono">{data.stats.totalAnswers}편</strong> ·{" "}
            <strong className="mono">{data.stats.distinctEntityCount}개</strong> 제품/브랜드를 벌크 API로 전수 점검한
            결과입니다.
          </p>
          <div className="audit-ledger-box">
            <div className="ledger-row">
              <span className="ledger-row-title">
                1. “조용·저소음” 주장 답변 중 dB 숫자가 아예 없는 비율 (답변 단위)
              </span>
              <span className="ledger-row-metric" style={{ color: "var(--vermilion)" }}>
                {data.stats.noNumberQuietAnswers} / {data.stats.quietClaimAnswers}편 ({data.stats.noNumberQuietPct}%)
              </span>
              <span className="ledger-row-sub">
                전체 {data.stats.totalAnswers}편 중 조용 주장은 {data.stats.quietClaimAnswers}편({data.stats.quietClaimPct}%)이며,
                4편 중 3편 이상이 숫자 없이 형용사만 씁니다.{" "}
                <a href={genrankCategoryUrl("products-home-air")} target="_blank" rel="noopener noreferrer">
                  GenRank 공기·냉방 원문 ({data.weekStart}) ↗
                </a>
              </span>
            </div>

            <div className="ledger-row">
              <span className="ledger-row-title">
                2. AI 원문에 나온 dB 수치 중 야간 참고선(40 dB) 이하만 인용한 비율 (수치 단위)
              </span>
              <span className="ledger-row-metric" style={{ color: "var(--amber)" }}>
                {data.stats.below40DbMentions} / {data.stats.totalDbMentions}건 ({data.stats.below40DbMentionsPct}%)
              </span>
              <span className="ledger-row-sub">
                dB가 1개라도 나온 답변은 {data.stats.answersWithAnyDb}/{data.stats.totalAnswers}편뿐이며, 대부분 취침·최저
                모드(≤38dB: {data.stats.lowModeDbMentions}건·{data.stats.lowModeDbMentionsPct}%)를 적습니다(층간소음 야간
                공기전달 40dB 규칙은 가전 규제가 아닌 주거 참고선).{" "}
                <a href={STATUTORY_NOISE_REFS.nightAirborneUrl} target="_blank" rel="noopener noreferrer">
                  공동주택 야간 40dB 규칙 ↗
                </a>
              </span>
            </div>

            {topSearchModel && lowChatModel && (
              <div className="ledger-row">
                <span className="ledger-row-title">
                  3. 같은 44개 가전 질문에서 AI 서비스별 ‘조용하다’ 언급 관찰 차이
                </span>
                <span className="ledger-row-metric" style={{ color: "var(--vermilion)" }}>
                  {topSearchModel.quietClaimPct}% vs {lowChatModel.quietClaimPct}%
                </span>
                <span className="ledger-row-sub">
                  {topSearchModel.modelName}는 {topSearchModel.totalAnswers}편 중 {topSearchModel.quietClaimAnswers}편에서
                  “조용하다”고 답하며 {topSearchModel.noNumberQuietPct}%에서 dB를 빠뜨렸고, {lowChatModel.modelName}는{" "}
                  {lowChatModel.quietClaimAnswers}/{lowChatModel.totalAnswers}편만 사용했습니다(문체·검색 연동에 따른 관찰
                  차이이며 원인까지 단정하지 않음).{" "}
                  <a
                    href={genrankQuestionUrl(topSearchModel.sampleQuestionSlug)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GenRank 표본 질문 ({data.weekStart}) ↗
                  </a>
                </span>
              </div>
            )}

            <div className="ledger-row">
              <span className="ledger-row-title">
                4. 공식 최대 dB 미표기 인기 가전 & 야간 40dB 초과 확인 모델
              </span>
              <span className="ledger-row-metric" style={{ color: "var(--amber)" }}>
                미표기 {data.stats.unpublishedMaxProducts}종 · 초과 {data.stats.exceedingLegal40Products}종
              </span>
              <span className="ledger-row-sub">
                AI 최다 추천 가전 14종 중 {data.stats.unpublishedMaxProducts}종은 제조사 공식 사양표에 최대 dB 자체가
                비어 있고, 공식 확인된 6종 중 5종({data.stats.exceedingLegal40Products}종)이 야간 40dB 기준선을
                넘깁니다.{" "}
                <a href={genrankCategoryUrl("products-home-appliances-small")} target="_blank" rel="noopener noreferrer">
                  GenRank 소형가전 순위 ({data.weekStart}) ↗
                </a>
              </span>
            </div>
          </div>
        </section>

        {/* Section 2: Per-AI-Model Real-Name Omission Table */}
        <section className="ledger-section" aria-labelledby="model-bias-heading">
          <p className="section-kicker">DISCOVERY 02 · AI 모델별 ‘조용하다’ 남발 및 dB 누락률 실명 비교</p>
          <h2 id="model-bias-heading" className="section-heading">
            어느 AI가 가장 자주 dB 없이 “조용하다”고 말할까?
          </h2>
          <p className="section-desc">
            동일한 가전 질문 묶음(10편 이상 응답한 모델)에 대해 각 AI의 실제 원문 텍스트를 자동 집계했습니다.
          </p>
          <ul className="list-ledger">
            {data.modelBiasRows.map((row) => (
              <li key={row.modelName} className="list-ledger-item">
                <div className="list-item-main">
                  <strong>{row.modelName}</strong>
                  <div className="list-item-meta">
                    응답 <span className="mono">{row.totalAnswers}편</span> 중 조용 언급{" "}
                    <span className="mono">
                      {row.quietClaimAnswers}편({row.quietClaimPct}%)
                    </span>{" "}
                    · dB 언급 <span className="mono">{row.dbMentions}건</span> (40dB 이하{" "}
                    <span className="mono">{row.below40DbMentions}건</span>)
                  </div>
                </div>
                <div className="list-item-right">
                  <span
                    className={`stamp-badge ${
                      row.noNumberQuietPct >= 80 ? "stamp-danger" : row.noNumberQuietPct >= 60 ? "stamp-warn" : "stamp-ok"
                    }`}
                  >
                    숫자 없음 {row.noNumberQuietAnswers}/{row.quietClaimAnswers}편 ({row.noNumberQuietPct}%)
                  </span>
                  <a
                    href={genrankQuestionUrl(row.sampleQuestionSlug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary"
                  >
                    GenRank 원문 ↗
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Section 3: Same-Answer Self-Contradictions */}
        {data.contradictions.length > 0 && (
          <section className="ledger-section" aria-labelledby="contradiction-heading">
            <p className="section-kicker">
              DISCOVERY 03 · 한 답변 안의 자기모순 & 조건 고백 ({data.stats.selfContradictionCount}편 발견)
            </p>
            <h2 id="contradiction-heading" className="section-heading">
              같은 AI 답변 안에 “조용하다”와 “소음이 크다”가 동시에 적힌 사례
            </h2>
            <p className="section-desc">
              앞에서는 저소음·최저 dB를 추천하면서 뒤에서는 강풍·실사용 소음을 경고하는 실제 GenRank 원문입니다.
            </p>
            <ul className="list-ledger">
              {data.contradictions.slice(0, 5).map((c, idx) => (
                <li key={`${c.questionSlug}-${c.modelName}-${idx}`} className="list-ledger-item" style={{ alignItems: "flex-start" }}>
                  <div className="list-item-main" style={{ flex: "1 1 100%" }}>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <Link href={`/q/${c.questionSlug}`} className="list-item-link">
                        “{c.questionText}” — {c.modelName} ({c.weekStart})
                      </Link>
                      <a
                        href={genrankQuestionUrl(c.questionSlug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="source-chip"
                      >
                        GenRank 원문 확인 ↗
                      </a>
                    </div>
                    <div className="list-item-meta" style={{ color: "var(--ink)", lineHeight: 1.5 }}>
                      <strong style={{ color: "var(--pine)" }}>[{c.quietPhrase}]</strong> “{c.quietExcerpt}”
                    </div>
                    <div className="list-item-meta" style={{ color: "var(--ink)", lineHeight: 1.5, marginTop: 4 }}>
                      <strong style={{ color: "var(--vermilion)" }}>[{c.loudWarningPhrase}]</strong> “{c.loudExcerpt}”
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Section 4: Top Questions with Highest Quiet Omission */}
        <section className="ledger-section" aria-labelledby="questions-ledger-heading">
          <p className="section-kicker">QUESTION AUDIT TAPE · 49개 질문 중 숫자 누락 상위 질문</p>
          <h2 id="questions-ledger-heading" className="section-heading">
            어느 가전 질문에서 dB 조건이 가장 많이 빠질까?
          </h2>
          <p className="section-desc">
            질문을 누르면 AI 모델별 전체 원문 인용구와 추출된 dB 수치를 확인할 수 있습니다 (전체 {data.questions.length}개
            질문 연동 · 상위 14개 표시).
          </p>
          <ul className="list-ledger">
            {data.questions.slice(0, 14).map((q) => (
              <li key={q.slug} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/q/${q.slug}`} className="list-item-link">
                    {q.text}
                  </Link>
                  <div className="list-item-meta">
                    측정 <span className="mono">{q.weekStart}</span> · 조용 언급{" "}
                    <span className="mono">
                      {q.quietClaimAnswers}/{q.totalAnswers}편
                    </span>{" "}
                    · 숫자 없음 <span className="mono">{q.noNumberQuietAnswers}편</span>
                    {q.lowestDbCited !== null ? ` · 최저 인용 ${q.lowestDbCited} dB` : " · dB 수치 0건"}
                  </div>
                </div>
                <div className="list-item-right">
                  {q.noNumberQuietAnswers > 0 ? (
                    <span className="stamp-badge stamp-danger">숫자 없음 {q.noNumberQuietAnswers}편</span>
                  ) : q.lowestDbCited !== null && q.lowestDbCited <= 40 ? (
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

        {/* Section 5: Category Directory + Edge-State Verification Links */}
        <section className="ledger-section" aria-labelledby="categories-heading">
          <p className="section-kicker">CATEGORIES & EDGE STATES · 부문별 순위 및 예외 상태 확인</p>
          <h2 id="categories-heading" className="section-heading">
            4개 가전 부문별 GenRank 실시간 순위
          </h2>
          <ul className="list-ledger">
            {data.categories.map((c) => (
              <li key={c.config.key} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/c/${c.config.key}`} className="list-item-link">
                    {c.config.shortLabel} — {c.config.nameKo}
                  </Link>
                  <div className="list-item-meta">
                    등록 브랜드 <span className="mono">{c.totalBrands}개</span> · 점검 질문{" "}
                    <span className="mono">{c.questionCount}개</span> · 숫자 없음{" "}
                    <span className="mono">{c.noNumberQuietAnswers}편</span> · 기준{" "}
                    <span className="mono">{data.weekStart}</span>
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
          <div className="status-banner-actions" style={{ marginTop: 14 }}>
            <Link href="/?state=empty" className="btn-secondary">
              빈 화면 상태 확인
            </Link>
            <Link href="/?state=slow" className="btn-secondary">
              응답 지연 안내 확인
            </Link>
            <Link href="/?state=error" className="btn-secondary">
              API 오류 복구 확인
            </Link>
            <Link href="/methodology" className="btn-secondary">
              7개 API 경로 · 검증 근거
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter weekStart={data.weekStart} />
    </>
  );
}
