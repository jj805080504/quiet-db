# 조용하다, 몇 dB? (`quiet-db`)

- **누가 언제:** **원룸·오피스텔 자취생과 아기를 재우는 부모가, 공기청정기·창문형 에어컨·음식물처리기를 결제하기 직전 밤 11시 침대 옆에서 “이거 켜고 진짜 잘 수 있나?” 확인할 때** 여는 아날로그 소음계입니다.
- **배포 주소:** https://quiet-db.vercel.app
- **시연 영상 (한국어 내레이션 + 취침↔최대 실제 상대 청음):** https://youtu.be/H8VvBs_WMpE
- **데이터 출처:** [GenRank.com](https://www.genrank.com/ko-kr) API v2 실시간 연동 (매주 일요일 자동 갱신)

![밤 11시 375px 첫 화면 — 스크롤 없이 소음계·40dB 법정선·바로 들어 보기 버튼 노출](public/docs/phone-375.png)

---

## 1. 첫 화면에서 바로 하는 일 (`docs/phone-layout.md`)

설명을 읽지 않고 `375×812` 첫 화면(`y ≤ 689.8px`, 스크롤 `0px`)에서 바로 작동합니다.
1. **위닉스 제로 S** 등 결제 후보를 고르면 검은 바늘은 GenRank 실시간 AI 원문 수치(숫자가 없으면 `0` 핀 정지 + **“숫자 없음”** 도장), 붉은 바늘은 제조사 실제 가동 dB, 황동선은 **한국 야간 법정 기준선 `40 dB(A)`**을 가리킵니다.
2. **`AI 말한 조건(취침)` ↔ `실제 가동(최대)`** 스위치와 **`[바로 들어 보기]`**로 두 모드의 상대 크기 차이(`10^((low-max)/20)`, 압축기 미사용·안전 상한 `0.42`)를 직접 듣습니다.
3. **`[+ 밤 11시 자장가 얹기]`** 또는 **`[내 목소리 2.5초 녹음해 덮어보기]`**(브라우저 RAM 전용·서버 전송 `0바이트`)로 실제 가동 시 목소리가 묻히는 체감을 확인합니다.

---

## 2. 데이터에서 찾은 4가지 사실 (`2026-12-20` 측정 · 49개 가전 질문 · 답변 303편 · 1,084개 제품)

GenRank 4개 가전 부문 전체 49개 질문을 벌크 API로 전수 점검했습니다(제품 모델코드 `RF85DB` 등 오탐 배제 · 답변 단위와 dB 수치 단위 분리).

1. **조용 주장 답변의 `77.8%` (`63 / 81편`)에는 dB 숫자가 0개**입니다(전체 303편 중 조용 주장 81편·26.7%).
2. **원문에 나온 dB 수치의 `71.1%` (`27 / 38건`)가 공동주택 야간 공기전달 참고선 `40 dB(A)` 이하**의 취침·최저 모드(≤38dB: `28/38건 · 73.7%`)를 인용합니다(가전 단품 규제가 아닌 야간 주거 참고선). 공식 최대 dB가 확인된 6종 중 정직 대조군(LG 디오스 식기세척기 표준 34dB)을 제외한 **5종(`49.1~72.0 dB`)이 40dB 참고선을 넘깁니다**.
3. **같은 44개 질문에서 AI 서비스별 관찰 차이:** `Naver AI Tab`은 **`43.2%` (`19/44편`)**에서 “조용하다”고 답하며 **`84.2%` (`16/19편`)**에서 dB를 빠뜨렸고(`Google AI Overviews` `88.9%` 누락), `GPT-6 Luna`는 **`4.5%` (`2/44편`)**만 사용했습니다(원인까지 단정하지 않은 관찰 결과).
4. **한 답변 안 자기모순 `11편` & 최대 dB 미표기 `8/14종`:** 같은 답변에서 “최저 32dB로 잠귀 밝은 사람에게 적합”과 “소음이 크다는 후기”를 함께 쓰거나, 인기 1위 추천 가전(미닉스 더 플렌더 PRO·LG 퓨리케어 Hit 등 8종)의 제조사 사양표에 최대 dB 자체가 비어 있어 **“판정 불가”**로 분리하고 판매처 문의 문구 1클릭 복사를 제공합니다.

---

## 3. GenRank API v2 7개 경로 · 검증 문서 · 실행

서버 전용(`src/lib/genrank.ts`, `server-only`, 키 노출 `0`)으로 7개 경로를 주간 `run.id` 캐시로 연동합니다:
`GET /runs`, `/categories`, `/categories/{key}/rankings`, `/categories/{key}/questions`, `/questions/results?slugs=...` (5회 벌크 호출), `/questions/{slug}/results`, `/entities/{id}/overview`.

- **모바일 6개 폭 실측 (`320~430px` 0px 넘침 · 24/24 통과) & 디자인 규칙(`tokens.css`, `responsive.css`):** [`docs/phone-check.md`](docs/phone-check.md) · [`docs/phone-layout.md`](docs/phone-layout.md)
- **라우트별 개별 `<title>`·`<meta>`·`/api/og` · 70개 URL `sitemap.xml` · 예외 상태(`/?state=empty|slow|error`, `StatusBanners.tsx`, `error.tsx`):** [`docs/pages-report.md`](docs/pages-report.md)
- **함께 쓴 바깥 자료:** 국가법령정보센터 「공동주택 층간소음의 범위와 기준에 관한 규칙」 제3조·별표(야간 공기전달 `40 dB(A)`), 제조사 공식 스펙 14건(`src/lib/appliances.ts`), Web Audio API.

```bash
cp .env.example .env.local   # GENRANK_API_KEY 설정
npm install && npm run build && npm run start
```
