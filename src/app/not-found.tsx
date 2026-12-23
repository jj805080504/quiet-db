import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="desk-main">
        <section className="status-banner" role="status">
          <h1 className="status-banner-title">찾으시는 가전·질문 페이지를 찾을 수 없습니다 (404)</h1>
          <p className="status-banner-body">
            주소가 바뀌었거나 아직 소음 대조 카탈로그에 등록되지 않은 모델입니다. 기본 소음계 화면에서 점검 중인
            가전 14종과 질문 12개를 확인해 보세요.
          </p>
          <div className="status-banner-actions">
            <Link href="/" className="btn-secondary">
              소음계 홈으로 돌아가기
            </Link>
            <Link href="/methodology" className="btn-secondary">
              측정 근거 보기
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
