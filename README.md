# 조용하다, 몇 dB? (`quiet-db`)

AI가 “조용하다·저소음”이라고 추천한 가전 답변에서 **빠진 작동 모드(취침 vs 실제 가동)와 데시벨(dB) 수치**를 아날로그 소음계 바늘과 상대 청음으로 대조하는 웹 계측 도구입니다.

- **배포 주소:** https://quiet-db.vercel.app
- **시연 영상 (한국어 내레이션 · 상대 청음 포함):** https://youtu.be/H8VvBs_WMpE
- **데이터 출처:** [GenRank.com](https://www.genrank.com/ko-kr) API v2 실시간 연동 (매주 일요일 새 측정 자동 갱신)
- **모바일 6개 해상도 점검표:** [`docs/phone-check.md`](docs/phone-check.md)

---

## 1. 실시간 GenRank.com 원문에서 확인한 문제 (`2026-12-20` 측정 주)

공기청정기·창문형/이동식 에어컨·제습기·서큘레이터·음식물처리기·믹서기·식기세척기·로봇청소기 **12개 질문 · 실시간 AI 답변 73편**을 자동 점검한 결과(답변 단위와 dB 언급 단위를 엄격히 분리):

- **“조용·저소음·정숙” 주장 답변:** `45 / 73편 (62%)`
- **그중 dB 숫자가 0개인 답변:** `29 / 45편 (64%)` → 소음계의 검은 AI 바늘이 `0` 핀에 멈추고 **“숫자 없음 · 조건 미기재”** 도장이 찍힙니다.
- **원문에 등장한 dB 수치 중 취침·최저 구간(≤38 dB 또는 취침 문맥):** `23 / 29건 (79%)`
- **제조사 공식 사양표에 최대 가동 dB 자체가 미표기인 가전:** `8 / 14종` → 임의 추정 대신 **“최대 dB 미표기 · 판정 불가”**로 분리하고 판매처 문의 문구 복사를 제공합니다.

---

## 2. 핵심 기능과 음향 정직성

1. **단일 아날로그 소음계 UI (`src/components/AnalogDialSvg.tsx`, `SplMeterStudio.tsx`):** 카드 그리드·대시보드 대신 모눈종이 위의 계측기 한 대로 첫 화면에서 바로 시료 선택·바늘 대조·모델별 GenRank 측정 테이프 확인이 가능합니다.
2. **작동 조건 스위치 & Web Audio 상대 청음 (`src/lib/audioEngine.ts`):** `AI가 말한 조건(취침·최소)` ↔ `실제 가동 조건(표준·최대)` 스위치로 바늘과 합성음의 상대 크기 차이를 직접 듣습니다. 최대 음량을 안전 상한(`0.42`)에 고정하고 취침 모드를 `10^((low-max)/20)` 비율로 낮추며(압축기 미사용), 절대 음압·음색이 아님을 화면에 고정 고지합니다.
3. **내 방 상대 레벨 3초 측정(선택) & 3개 프리셋:** 마이크 요청 시 `echoCancellation/noiseSuppression/autoGainControl: false`를 요청하며 기기 밖 전송 `0바이트`, 교정 SPL이 아닌 상대 추정치로만 표기합니다. 권한 없이도 3개 방 기준 프리셋으로 동작합니다.
4. **즉시 행동 & 주간 재방문 루프 (`/check`):** 판매처 최대 dB 문의 문구 복사, `localStorage` 측정 기록지(다음 주 일요일 GenRank 측정과 dB 변화 자동 대조), 일요일 21시 `.ics` 알림, 판독표 PNG 저장을 제공합니다.

---

## 3. GenRank API v2 6개 경로 & 안정성·검색 노출

모든 API 호출은 서버 전용(`src/lib/genrank.ts`, `import "server-only"`)이며 `GENRANK_API_KEY`를 클라이언트에 노출하지 않습니다.

1. `/api/v2/runs?language=ko` (15분 TTL, 새 일요일 `run.id` 감지 시 캐시 자동 무효화)
2. `/api/v2/categories?language=ko` (`/methodology` 622개 부문 확인)
3. `/api/v2/categories/{key}/rankings?language=ko` (`/`, `/c/[key]`)
4. `/api/v2/categories/{key}/questions?language=ko` (`/c/[key]`)
5. `/api/v2/questions/{slug}/results?language=ko` (`/`, `/q/[slug]` 실시간 `response_text` 파싱)
6. `/api/v2/entities/{id}/overview?language=ko` (`/p/[slug]` 4주 포함률·인용 도메인)

- **예외 상태 확인 URL:** 빈 화면 `/?state=empty`, 응답 지연 `/?state=slow`, 오류 복구 `/?state=error`, 라우트별 `loading.tsx` 및 `error.tsx`.
- **검색 노출:** `src/lib/seo.ts`로 `/`, `/p/[slug]`, `/c/[key]`, `/q/[slug]`, `/check`, `/methodology` 페이지별 `title`·`description`·`og:image`(`/api/og`)를 개별 생성하고 `sitemap.xml`(33개 URL)·`robots.txt`를 제공합니다.
- **디자인·반응형:** `src/app/tokens.css`(모눈종이 `#f4f1e8`·잉크 `#171a1c`·주홍 `#c22820`·황동 `#97580c`·송록 `#155c42`) 및 `src/app/responsive.css`(`320~430px` 6개 뷰포트 0px 오버플로 검증 완료, [`docs/phone-check.md`](docs/phone-check.md)).

---

## 4. 로컬 실행

```bash
cp .env.example .env.local   # GENRANK_API_KEY 설정
npm install
npm run build && npm run start
```
