import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { AUDITED_QUESTIONS } from "@/lib/appliances";
import { formatWeekLabel, genrankQuestionUrl } from "@/lib/genrank";
import { buildPageMetadata } from "@/lib/seo";
import { buildQuestionDetail } from "@/lib/service";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const cfg = AUDITED_QUESTIONS.find((q) => q.slug === slug);
  const label = cfg?.shortLabel || slug;
  return buildPageMetadata({
    title: `${label} 질문 AI 소음 답변 원문 점검`,
    description: `GenRank.com 실시간 한국어 질문(${label})에 대한 주요 AI 모델별 답변 원문에서 '조용하다' 주장과 dB 수치 누락 여부를 점검합니다.`,
    path: `/q/${slug}`,
    ogTitle: `${label} AI 소음 답변 점검`,
    ogSub: "AI 모델별 원문 인용구에서 dB 숫자 누락·최저 모드 인용 여부를 직접 대조",
    ogBadge: "GenRank 질문 원문 테이프",
  });
}

export default async function QuestionDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detail = await buildQuestionDetail(slug);
  if (!detail) notFound();

  const { summary, relatedAppliances, weekStart } = detail;

  return (
    <>
      <SiteHeader />
      <main className="desk-main">
        <div className="masthead-eyebrow">
          <Link href="/" className="source-chip">
            ← 전체 소음계로 돌아가기
          </Link>
          <a
            href={genrankQuestionUrl(summary.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="source-chip"
          >
            출처: GenRank.com 질문 원문 ↗
          </a>
        </div>

        <header className="desk-masthead">
          <h1 className="desk-title">“{summary.text}”</h1>
          <p className="desk-lead">
            {formatWeekLabel(weekStart)} · 전체 답변 <strong className="mono">{summary.totalAnswers}편</strong> 중
            조용 언급 <strong className="mono">{summary.quietClaimAnswers}편</strong> · 그중 dB 숫자 없음{" "}
            <strong className="mono">{summary.noNumberQuietAnswers}편</strong> · dB 수치 언급{" "}
            <strong className="mono">{summary.totalDbMentions}건</strong>
            {summary.lowestDbCited !== null ? ` (최저 ${summary.lowestDbCited} dB)` : ""}
          </p>
        </header>

        <section className="ledger-section" style={{ marginTop: 16 }}>
          <p className="section-kicker">MODEL-BY-MODEL TAPES · AI 모델별 원문 인용구</p>
          <h2 className="section-heading">이번 주 AI 답변 테이프 ({summary.tapes.length}편)</h2>
          <ul className="list-ledger">
            {summary.tapes.map((tape, i) => (
              <li key={`${tape.modelId}-${i}`} className="list-ledger-item" style={{ alignItems: "flex-start" }}>
                <div className="list-item-main" style={{ flex: "1 1 100%" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                    <strong>
                      {tape.modelName}{" "}
                      <span className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                        ({tape.provider} · 인용 {tape.citationCount}건)
                      </span>
                    </strong>
                    <span
                      className={`stamp-badge ${
                        tape.status === "NO_NUMBER"
                          ? "stamp-danger"
                          : tape.status === "LOW_MODE_ONLY"
                            ? "stamp-warn"
                            : tape.status === "OPERATING_NUMBER"
                              ? "stamp-ok"
                              : ""
                      }`}
                    >
                      {tape.status === "NO_NUMBER"
                        ? "숫자 없음 · 조건 미기재"
                        : tape.status === "LOW_MODE_ONLY"
                          ? `최저·취침 ${tape.quotedDb}dB 인용`
                          : tape.status === "OPERATING_NUMBER"
                            ? `가동 ${tape.quotedDb}dB 언급`
                            : "조용·dB 언급 없음"}
                    </span>
                  </div>
                  <blockquote className="tape-quote" style={{ marginBottom: 4 }}>
                    “{tape.quoteExcerpt}”
                  </blockquote>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {relatedAppliances.length > 0 && (
          <section className="ledger-section">
            <p className="section-kicker">LINKED SPECIMENS · 연결된 소음계 시료</p>
            <h2 className="section-heading">이 질문에서 추천된 가전 바로 소리 비교하기</h2>
            <ul className="list-ledger">
              {relatedAppliances.map((item) => (
                <li key={item.spec.slug} className="list-ledger-item">
                  <div className="list-item-main">
                    <Link href={`/p/${item.spec.slug}`} className="list-item-link">
                      {item.spec.name}
                    </Link>
                    <div className="list-item-meta">
                      공식 최저 <span className="mono">{item.spec.minDb !== null ? `${item.spec.minDb}dB` : "미표기"}</span>{" "}
                      ↔ 최대 <span className="mono">{item.spec.maxDb !== null ? `${item.spec.maxDb}dB` : "공식 미표기"}</span>
                    </div>
                  </div>
                  <div className="list-item-right">
                    <Link href={`/p/${item.spec.slug}`} className="btn-secondary">
                      소음계로 열기 →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter weekStart={weekStart} />
    </>
  );
}
