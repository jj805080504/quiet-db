# 라우트별 SSR 메타 · 공유 그림 · GenRank 원문 링크 실측 보고서 (`docs/pages-report.md`)

- **실측 대상:** 프로덕션 빌드 (`next start`) · `sitemap.xml` 색인 대상 **70개 URL**
- **검증 항목:** 각 경로의 HTTP 응답 코드, 개별 `<title>`, `<meta name="description">`, 동적 `<meta property="og:image">`, 페이지 내 실시간 `<a href="https://www.genrank.com/ko-kr/...">` 개수

## 1. 주요 라우트별 실측 결과

| 경로 | HTTP | 개별 `<title>` | `<meta description>` 요약 | `<meta og:image>` | `GenRank` 링크 수 |
|---|---:|---|---|---|---:|
| `/` | 200 | 조용하다, 몇 dB? — 밤 11시 결제 직전 가전 소음 대조 소음계 | 원룸 자취생과 아기 재우는 부모가 결제 직전 밤 11시 침대 옆에서 AI의 &#x27;조용하다&#x27;… | 동적 `/api/og` 고유 파라미터 | 41 |
| `/p/winix-zero-s` | 200 | 위닉스 제로 S 소음 실측 대조 (최저 26 dB vs 최대 49.1 dB) \| 조용하다, 몇 dB? | 위닉스 제로 S에 대한 GenRank.com 실시간 AI &#x27;조용하다&#x27; 답변 원문과 제조… | 동적 `/api/og` 고유 파라미터 | 8 |
| `/p/xiaomi-purifier-4-lite` | 200 | 샤오미 스마트 공기청정기 4 라이트 소음 실측 대조 (최저 33.4 dB vs 최대 61 dB) \| 조용하다, 몇 dB? | 샤오미 스마트 공기청정기 4 라이트에 대한 GenRank.com 실시간 AI &#x27;조용하다&#x27… | 동적 `/api/og` 고유 파라미터 | 7 |
| `/p/minix-the-flender-pro` | 200 | 미닉스 더 플렌더 PRO 소음 실측 대조 (최저 19.9 dB vs 최대 공식 미표기) \| 조용하다, 몇 dB? | 미닉스 더 플렌더 PRO에 대한 GenRank.com 실시간 AI &#x27;조용하다&#x27; 답변 원… | 동적 `/api/og` 고유 파라미터 | 6 |
| `/p/lg-dios-dishwasher-12` | 200 | LG 디오스 오브제컬렉션 12인용 식기세척기 소음 실측 대조 (최저 31 dB vs 최대 34 dB) \| 조용하다, 몇 dB? | LG 디오스 오브제컬렉션 12인용 식기세척기에 대한 GenRank.com 실시간 AI &#x27;조용하다… | 동적 `/api/og` 고유 파라미터 | 5 |
| `/c/products-home-air` | 200 | 공기·냉방 (공기청정기·에어컨·제습기·서큘레이터·가습기) AI 소음 조건 대조 \| 조용하다, 몇 dB? | 공기청정기·에어컨·제습기·서큘레이터·가습기 부문 GenRank.com 실시간 브랜드 순위와 AI 답변의 … | 동적 `/api/og` 고유 파라미터 | 41 |
| `/c/products-home-appliances-small` | 200 | 주방 소형 (음식물처리기·초고속 믹서기·에어프라이어) AI 소음 조건 대조 \| 조용하다, 몇 dB? | 음식물처리기·초고속 믹서기·에어프라이어 부문 GenRank.com 실시간 브랜드 순위와 AI 답변의 &#… | 동적 `/api/og` 고유 파라미터 | 30 |
| `/q/air-purifiers-home-use-ko` | 200 | 가정용 공기청정기 질문 AI 소음 답변 원문 점검 \| 조용하다, 몇 dB? | GenRank.com 실시간 한국어 질문(가정용 공기청정기)에 대한 주요 AI 모델별 답변 원문에서 &#… | 동적 `/api/og` 고유 파라미터 | 2 |
| `/q/home-air-best-portable` | 200 | 창문형 에어컨 질문 AI 소음 답변 원문 점검 \| 조용하다, 몇 dB? | GenRank.com 실시간 한국어 질문(창문형 에어컨)에 대한 주요 AI 모델별 답변 원문에서 &#x2… | 동적 `/api/og` 고유 파라미터 | 2 |
| `/check` | 200 | 내 측정 기록지 — 매주 일요일 AI 소음 답변 변화 추적 \| 조용하다, 몇 dB? | 구매 후보 가전과 내 방 기준 추정치를 브라우저 기록지에 꽂아 두고, 매주 일요일 GenRank.com … | 동적 `/api/og` 고유 파라미터 | 1 |
| `/methodology` | 200 | 측정·검증 근거 — GenRank API v2 연동 · 음향 공식 · 제조사 출처 \| 조용하다, 몇 dB? | 조용하다, 몇 dB?가 GenRank.com API v2 7개 경로에서 49개 가전 질문·303편 실시간 AI 답변을… | 동적 `/api/og` 고유 파라미터 | 1 |
| `/?state=empty` | 200 | 조용하다, 몇 dB? — 밤 11시 결제 직전 가전 소음 대조 소음계 | 원룸 자취생과 아기 재우는 부모가 결제 직전 밤 11시 침대 옆에서 AI의 &#x27;조용하다&#x27;… | 동적 `/api/og` 고유 파라미터 | 37 |
| `/?state=slow` | 200 | 조용하다, 몇 dB? — 밤 11시 결제 직전 가전 소음 대조 소음계 | 원룸 자취생과 아기 재우는 부모가 결제 직전 밤 11시 침대 옆에서 AI의 &#x27;조용하다&#x27;… | 동적 `/api/og` 고유 파라미터 | 41 |
| `/?state=error` | 200 | 조용하다, 몇 dB? — 밤 11시 결제 직전 가전 소음 대조 소음계 | 원룸 자취생과 아기 재우는 부모가 결제 직전 밤 11시 침대 옆에서 AI의 &#x27;조용하다&#x27;… | 동적 `/api/og` 고유 파라미터 | 0 |
| `/sitemap.xml` | 200 | sitemap (70 URLs) | - | - | 0 |
| `/robots.txt` | 200 | robots.txt (Allow: / + Sitemap) | - | - | 0 |

## 2. 첫 화면(`/`) 배포 HTML에서 추출한 실제 GenRank.com 연결 링크 발췌

```html
<a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">출처: GenRank.com (2026-12-20)· 다음 측정 2026-12-27 (D-4) ↗</a>
<a href="https://www.genrank.com/ko-kr/e/%EC%9C%84%EB%8B%89%EC%8A%A4-%EC%A0%9C%EB%A1%9C-s" target="_blank" rel="noopener noreferrer">GenRank 14위 ↗</a>
<a href="https://www.genrank.com/ko-kr/q/air-purifiers-home-use-ko" target="_blank" rel="noopener noreferrer">GenRank 질문 원문 ↗</a>
<a href="https://www.genrank.com/ko-kr/e/%EC%9C%84%EB%8B%89%EC%8A%A4-%EC%A0%9C%EB%A1%9C-s" target="_blank" rel="noopener noreferrer">GenRank 제품 페이지 ↗</a>
<a href="https://www.genrank.com/ko-kr/c/products-home-air" target="_blank" rel="noopener noreferrer">GenRank 카테고리 순위 ↗</a>
<a href="https://www.genrank.com/ko-kr/c/products-home-air" target="_blank" rel="noopener noreferrer">GenRank 공기·냉방 원문 (2026-12-20) ↗</a>
```

## 3. 빈 화면 · 지연 · 오류 복구 UI 검증

- `/?state=empty` → `src/components/StatusBanners.tsx` (`role="status"`: "선택한 조건에 해당하는 가전 측정 기록이 없습니다" + 기본 소음계 복귀 버튼)
- `/?state=slow` → `src/components/StatusBanners.tsx` (직전 성공 주간 측정 캐시 안내 + 다시 불러오기 버튼)
- `/?state=error` → `src/app/error.tsx` (`role="alert"`: 순수 한국어 복구 안내 + `다시 불러오기` + `GenRank.com 바로가기`)
- 로딩 스켈레톤 → `src/app/loading.tsx`, `src/app/p/[slug]/loading.tsx`, `src/app/c/[key]/loading.tsx`, `src/app/q/[slug]/loading.tsx`
