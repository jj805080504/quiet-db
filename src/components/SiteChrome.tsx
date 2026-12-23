import Link from "next/link";

export function SiteHeader({ currentPath }: { currentPath?: "/" | "/check" | "/methodology" }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand-mark">
          <span>조용하다, 몇 dB?</span>
          <span className="brand-serial">SPL-01</span>
        </Link>
        <nav className="site-nav" aria-label="주요 메뉴">
          <Link href="/" aria-current={currentPath === "/" ? "page" : undefined}>
            소음계
          </Link>
          <Link href="/check" aria-current={currentPath === "/check" ? "page" : undefined}>
            내 기록지
          </Link>
          <Link href="/methodology" aria-current={currentPath === "/methodology" ? "page" : undefined}>
            측정 근거
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ weekStart }: { weekStart?: string }) {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div>
          <strong>조용하다, 몇 dB?</strong> — AI가 “조용하다”고 추천한 가전 답변에서 빠진 작동 모드와 실제 가동 소음을
          소음계 바늘로 대조하는 공개 검증 도구입니다.
        </div>
        <div>
          AI 추천 원문·순위 출처:{" "}
          <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">
            GenRank.com ↗
          </a>
          {weekStart ? ` (최신 측정 주: ${weekStart} · 매주 일요일 자동 갱신)` : " (매주 일요일 자동 갱신)"}
        </div>
        <div>
          브라우저 청음은 두 모드의 상대 크기 차이를 흉내 낸 합성 소리이며, 마이크 측정은 기기 밖으로 전송되지 않는
          로컬 상대 레벨 추정치입니다(교정 소음계 아님).
        </div>
        <div className="footer-links">
          <Link href="/">소음계 홈</Link>
          <Link href="/c/products-home-air">공기·냉방</Link>
          <Link href="/c/products-home-appliances-small">주방 소형</Link>
          <Link href="/c/products-home-appliances-major">대형 가전</Link>
          <Link href="/c/products-home-vacuums">청소기</Link>
          <Link href="/check">내 측정 기록지</Link>
          <Link href="/methodology">측정·검증 방법</Link>
        </div>
      </div>
    </footer>
  );
}
