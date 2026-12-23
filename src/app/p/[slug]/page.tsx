import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { SplMeterStudio } from "@/components/SplMeterStudio";
import { buildSellerInquiryMessage, getApplianceBySlug } from "@/lib/appliances";
import { formatWeekLabel, genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank";
import { buildPageMetadata } from "@/lib/seo";
import { buildApplianceDetail } from "@/lib/service";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const spec = getApplianceBySlug(slug);
  if (!spec) {
    return buildPageMetadata({
      title: "가전 정보를 찾을 수 없음",
      description: "요청하신 가전 소음 판독표가 등록되어 있지 않습니다.",
      path: `/p/${slug}`,
      ogTitle: "가전 정보 없음",
      ogSub: "조용하다, 몇 dB? 소음 대조 목록을 확인하세요.",
    });
  }

  const aiLabel = spec.minDb !== null ? `최저 ${spec.minDb} dB` : "dB 미표기";
  const maxLabel = spec.maxDb !== null ? `최대 ${spec.maxDb} dB` : "최대 공식 미표기";
  return buildPageMetadata({
    title: `${spec.name} 소음 실측 대조 (${aiLabel} vs ${maxLabel})`,
    description: `${spec.name}에 대한 GenRank.com 실시간 AI '조용하다' 답변 원문과 제조사 공식 스펙(${spec.minModeLabel} ↔ ${spec.maxModeLabel})을 아날로그 소음계로 대조합니다.`,
    path: `/p/${spec.slug}`,
    ogTitle: spec.name,
    ogSub: `${spec.deviceType} · ${spec.specNote.slice(0, 72)}`,
    ogBadge: `${spec.deviceType} 정밀 소음 판독`,
    ogAiDb: aiLabel,
    ogMaxDb: maxLabel,
  });
}

export default async function ApplianceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detail = await buildApplianceDetail(slug);
  if (!detail) notFound();

  const { item, overview, alternatives, weekStart } = detail;
  const inquiryText = buildSellerInquiryMessage(item.spec, item.primaryTape?.quotedDb ?? item.spec.minDb);

  return (
    <>
      <SiteHeader />
      <main className="desk-main">
        <div className="masthead-eyebrow">
          <Link href="/" className="source-chip">
            ← 전체 소음계로 돌아가기
          </Link>
          <span className="mono">{formatWeekLabel(weekStart)}</span>
        </div>

        <header className="desk-masthead">
          <h1 className="desk-title">{item.spec.name} — 소음 조건 정밀 판독표</h1>
          <p className="desk-lead">
            {item.spec.deviceType} · 제조사 공식 최저{" "}
            <strong className="mono">{item.spec.minDb !== null ? `${item.spec.minDb} dB` : "미표기"}</strong> ↔
            공식 최대{" "}
            <strong className="mono">{item.spec.maxDb !== null ? `${item.spec.maxDb} dB` : "공식 미표기"}</strong>
            {item.perceivedLoudnessRatio !== null && (
              <>
                {" "}
                (청감상 <strong className="mono">약 {item.perceivedLoudnessRatio}배</strong> · 음향 에너지{" "}
                <strong className="mono">약 {item.acousticPowerRatio}배</strong>)
              </>
            )}
          </p>
        </header>

        <SplMeterStudio appliances={[item]} weekStart={weekStart} initialSlug={item.spec.slug} compact />

        {/* Live GenRank Entity Overview Telemetry */}
        <section className="ledger-section">
          <p className="section-kicker">GENRANK ENTITY OVERVIEW · 실시간 엔티티 연결</p>
          <h2 className="section-heading">GenRank.com 실시간 언급·출처 근거</h2>
          <div className="audit-ledger-box">
            <div className="ledger-row">
              <span className="ledger-row-title">GenRank 공식 등록 엔티티</span>
              <span className="ledger-row-metric">
                <a href={genrankEntityUrl(item.spec.entitySlug)} target="_blank" rel="noopener noreferrer">
                  원문 페이지 열기 ↗
                </a>
              </span>
              <span className="ledger-row-sub">
                엔티티 슬러그: <code className="mono">{item.spec.entitySlug}</code>
              </span>
            </div>
            {overview?.entity?.score_summary?.inclusion_rate_4w !== undefined && (
              <div className="ledger-row">
                <span className="ledger-row-title">최근 4주 AI 답변 포함률 (GenRank Overview)</span>
                <span className="ledger-row-metric">
                  {Math.round(overview.entity.score_summary.inclusion_rate_4w * 100)}%
                </span>
                <span className="ledger-row-sub">출처: GenRank.com /api/v2/entities/{item.spec.entityId}/overview</span>
              </div>
            )}
            {overview?.sources && overview.sources.length > 0 && (
              <div className="ledger-row">
                <span className="ledger-row-title">AI가 이 제품을 설명할 때 자주 인용한 도메인</span>
                <span className="ledger-row-metric">{overview.sources.length}곳</span>
                <span className="ledger-row-sub">
                  {overview.sources
                    .slice(0, 6)
                    .map((s) => `${s.domain} (${s.answers}회)`)
                    .join(" · ")}
                </span>
              </div>
            )}
            <div className="ledger-row">
              <span className="ledger-row-title">제조사 공식 스펙 확인 출처</span>
              <span className="ledger-row-metric">
                <a href={item.spec.specSourceUrl} target="_blank" rel="noopener noreferrer">
                  {item.spec.specSourceName} ↗
                </a>
              </span>
              <span className="ledger-row-sub">{item.spec.specNote}</span>
            </div>
          </div>
        </section>

        {/* Ready-to-send Seller/CS Inquiry Box */}
        <section className="ledger-section">
          <p className="section-kicker">BUYER ACTION · 구매 전 확인 문구</p>
          <h2 className="section-heading">판매처·고객센터에 실제 가동 dB 묻기</h2>
          <p className="section-desc">
            쿠팡·네이버 쇼핑 Q&A나 브랜드 고객센터에 아래 문구를 그대로 붙여 넣어 표준·최대 가동 소음과 측정 거리를
            확인하세요.
          </p>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontFamily: "var(--font-sans)",
              fontSize: "0.86rem",
              lineHeight: 1.6,
              padding: "14px 16px",
              background: "var(--tape-paper)",
              border: "1.5px solid var(--border-strong)",
              borderRadius: "var(--radius-md)",
              margin: 0,
            }}
          >
            {inquiryText}
          </pre>
        </section>

        {/* Same-category alternatives */}
        {alternatives.length > 0 && (
          <section className="ledger-section">
            <p className="section-kicker">ALTERNATIVES · 같은 부문 비교 시료</p>
            <h2 className="section-heading">함께 대조해 볼 수 있는 가전</h2>
            <ul className="list-ledger">
              {alternatives.slice(0, 6).map((alt) => (
                <li key={alt.spec.slug} className="list-ledger-item">
                  <div className="list-item-main">
                    <Link href={`/p/${alt.spec.slug}`} className="list-item-link">
                      {alt.spec.name}
                    </Link>
                    <div className="list-item-meta">
                      {alt.spec.deviceType} · 최저{" "}
                      <span className="mono">{alt.spec.minDb !== null ? `${alt.spec.minDb}dB` : "미표기"}</span> ↔
                      최대 <span className="mono">{alt.spec.maxDb !== null ? `${alt.spec.maxDb}dB` : "공식 미표기"}</span>
                    </div>
                  </div>
                  <div className="list-item-right">
                    <Link href={`/p/${alt.spec.slug}`} className="btn-secondary">
                      소음계로 열기 →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
            <div className="status-banner-actions" style={{ marginTop: 12 }}>
              <Link href={`/c/${item.spec.categoryKey}`} className="btn-secondary">
                이 부문 전체 순위 보기
              </Link>
              <a
                href={genrankCategoryUrl(item.spec.categoryKey)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                GenRank 부문 순위 ↗
              </a>
              <a
                href={genrankQuestionUrl(item.spec.primaryQuestionSlug)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                GenRank 대표 질문 ↗
              </a>
            </div>
          </section>
        )}
      </main>
      <SiteFooter weekStart={weekStart} />
    </>
  );
}
