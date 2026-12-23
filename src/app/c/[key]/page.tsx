import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getCategoryConfig } from "@/lib/appliances";
import { formatWeekLabel, genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank";
import { buildPageMetadata } from "@/lib/seo";
import { buildCategoryDetail } from "@/lib/service";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const { key } = await params;
  const cfg = getCategoryConfig(key);
  if (!cfg) {
    return buildPageMetadata({
      title: "부문을 찾을 수 없음",
      description: "등록되지 않은 가전 부문입니다.",
      path: `/c/${key}`,
      ogTitle: "부문 없음",
      ogSub: "조용하다, 몇 dB? 가전 부문 목록을 확인하세요.",
    });
  }
  return buildPageMetadata({
    title: `${cfg.shortLabel} (${cfg.nameKo}) AI 소음 조건 대조`,
    description: `${cfg.nameKo} 부문 GenRank.com 실시간 브랜드 순위와 AI 답변의 '조용하다' dB 누락 현황을 확인하세요.`,
    path: `/c/${cfg.key}`,
    ogTitle: `${cfg.shortLabel} 가전 소음 대조`,
    ogSub: cfg.description,
    ogBadge: `GenRank 부문: ${cfg.shortLabel}`,
  });
}

export default async function CategoryDetailPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const detail = await buildCategoryDetail(key);
  if (!detail) notFound();

  const { config, rankings, categoryQuestions, auditedQuestions, appliances, weekStart } = detail;

  return (
    <>
      <SiteHeader />
      <main className="desk-main">
        <div className="masthead-eyebrow">
          <Link href="/" className="source-chip">
            ← 전체 소음계로 돌아가기
          </Link>
          <a
            href={genrankCategoryUrl(config.key)}
            target="_blank"
            rel="noopener noreferrer"
            className="source-chip"
          >
            출처: GenRank.com 부문 원문 ↗
          </a>
        </div>

        <header className="desk-masthead">
          <h1 className="desk-title">
            {config.shortLabel} — {config.nameKo}
          </h1>
          <p className="desk-lead">
            {config.description} · {formatWeekLabel(weekStart)} · GenRank 등록 브랜드{" "}
            <strong className="mono">{rankings.total}개</strong>
          </p>
        </header>

        <section className="ledger-section" style={{ marginTop: 18 }}>
          <p className="section-kicker">CURATED SPECIMENS · 이 부문의 정밀 소음 대조 가전</p>
          <h2 className="section-heading">소음계로 바로 대조할 수 있는 제품 ({appliances.length}종)</h2>
          <ul className="list-ledger">
            {appliances.map((item) => (
              <li key={item.spec.slug} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/p/${item.spec.slug}`} className="list-item-link">
                    {item.spec.name}
                  </Link>
                  <div className="list-item-meta">
                    {item.spec.deviceType} · 공식 최저{" "}
                    <span className="mono">{item.spec.minDb !== null ? `${item.spec.minDb}dB` : "미표기"}</span> ↔
                    최대 <span className="mono">{item.spec.maxDb !== null ? `${item.spec.maxDb}dB` : "공식 미표기"}</span>
                    {item.perceivedLoudnessRatio !== null ? ` · 청감 약 ${item.perceivedLoudnessRatio}배` : ""}
                  </div>
                </div>
                <div className="list-item-right">
                  <Link href={`/p/${item.spec.slug}`} className="btn-secondary">
                    소음계 판독 →
                  </Link>
                  <a
                    href={genrankEntityUrl(item.spec.entitySlug)}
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

        <section className="ledger-section">
          <p className="section-kicker">LIVE CATEGORY QUESTIONS · 부문 질문 점검</p>
          <h2 className="section-heading">이 부문에서 점검 중인 질문 ({auditedQuestions.length}개)</h2>
          <ul className="list-ledger">
            {auditedQuestions.map((q) => (
              <li key={q.slug} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/q/${q.slug}`} className="list-item-link">
                    {q.text}
                  </Link>
                  <div className="list-item-meta">
                    조용 언급 <span className="mono">{q.quietClaimAnswers}/{q.totalAnswers}편</span> · 숫자 없음{" "}
                    <span className="mono">{q.noNumberQuietAnswers}편</span>
                  </div>
                </div>
                <div className="list-item-right">
                  <Link href={`/q/${q.slug}`} className="btn-secondary">
                    원문 테이프 →
                  </Link>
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

        <section className="ledger-section">
          <p className="section-kicker">GENRANK TOP BRANDS · 실시간 부문 순위</p>
          <h2 className="section-heading">이번 주 GenRank 상위 브랜드 ({rankings.rankings.length}개)</h2>
          <p className="section-desc">
            GenRank.com `/categories/{config.key}/rankings` 실시간 데이터입니다. 부문 내 추가 질문{" "}
            {categoryQuestions.length}개도 함께 연동돼 있습니다.
          </p>
          <ul className="list-ledger">
            {rankings.rankings.slice(0, 15).map((r) => (
              <li key={r.id} className="list-ledger-item">
                <div className="list-item-main">
                  <span className="mono" style={{ marginRight: 8, fontWeight: 800 }}>
                    #{r.rank}
                  </span>
                  <strong>{r.name}</strong>
                  <span className="list-item-meta" style={{ marginLeft: 8 }}>
                    지수 <span className="mono">{Number(r.score).toFixed(1)}</span>
                  </span>
                </div>
                <div className="list-item-right">
                  <a
                    href={genrankEntityUrl(r.slug)}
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
      </main>
      <SiteFooter weekStart={weekStart} />
    </>
  );
}
