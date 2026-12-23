import type { SoundProfile } from "./audioEngine";

export type SpecStatus = "GAP_VERIFIED" | "LOW_GAP_HONEST" | "MAX_UNPUBLISHED" | "BOTH_UNPUBLISHED";

export interface AuditedCategoryConfig {
  key: string;
  shortLabel: string;
  nameKo: string;
  description: string;
}

export interface AuditedQuestionConfig {
  slug: string;
  categoryKey: string;
  shortLabel: string;
}

export interface ApplianceSpecEntry {
  slug: string; // clean URL slug (ASCII-friendly for clean share URLs)
  entityId: string; // verified GenRank entity UUID
  entitySlug: string; // verified GenRank entity slug
  name: string;
  shortName: string;
  categoryKey: string;
  deviceType: string;
  primaryQuestionSlug: string;
  relatedQuestionSlugs: string[];
  matchKeywords: string[];
  // Verified official specs (null means genuinely unpublished on manufacturer spec sheet)
  minDb: number | null;
  minModeLabel: string;
  maxDb: number | null;
  maxModeLabel: string;
  /** When maxDb is unpublished, reference preview dB ONLY for audible demo simulation with explicit label */
  demoFallbackMaxDb: number;
  specStatus: SpecStatus;
  specNote: string;
  specSourceName: string;
  specSourceUrl: string;
  soundProfile: SoundProfile;
  typicalUsageContext: string;
}

export const AUDITED_CATEGORIES: AuditedCategoryConfig[] = [
  {
    key: "products-home-air",
    shortLabel: "공기·냉방",
    nameKo: "공기청정기·에어컨·제습기·서큘레이터",
    description: "수면·취침 모드 dB만 강조되고 강풍·컴프레서 가동 소음이 자주 빠지는 공기·냉방 가전",
  },
  {
    key: "products-home-appliances-small",
    shortLabel: "주방 소형",
    nameKo: "음식물처리기·초고속 믹서기",
    description: "원룸·오피스텔 야간 사용이 잦지만 건조·분쇄·고속 회전 시 최대 소음 편차가 큰 소형 가전",
  },
  {
    key: "products-home-appliances-major",
    shortLabel: "대형 가전",
    nameKo: "식기세척기·벽걸이 에어컨",
    description: "표준 운전 소음을 공식 인증한 모델과 사양표에서 dB를 비워 둔 모델이 뚜렷하게 갈리는 대형 가전",
  },
  {
    key: "products-home-vacuums",
    shortLabel: "청소기",
    nameKo: "로봇청소기·무선청소기",
    description: "물걸레·건조 시 조용하지만 균형 흡입과 스테이션 자동 먼지비움 순간 70dB 이상 치솟는 청소 가전",
  },
];

// 12 live Korean GenRank questions across 4 categories (stays safely under 30 req/min burst cap!)
export const AUDITED_QUESTIONS: AuditedQuestionConfig[] = [
  { slug: "air-purifiers-home-use-ko", categoryKey: "products-home-air", shortLabel: "가정용 공기청정기" },
  { slug: "air-purifiers-offer-value-money-ko", categoryKey: "products-home-air", shortLabel: "가성비 공기청정기" },
  { slug: "home-air-best-portable", categoryKey: "products-home-air", shortLabel: "창문형 에어컨" },
  { slug: "home-air-transactional-portable", categoryKey: "products-home-air", shortLabel: "가성비 이동식 에어컨" },
  { slug: "home-air-best-humidity", categoryKey: "products-home-air", shortLabel: "제습기 브랜드" },
  { slug: "home-air-best-fan", categoryKey: "products-home-air", shortLabel: "서큘레이터" },
  { slug: "heating-cooling-appliances-small-homes-ko", categoryKey: "products-home-air", shortLabel: "작은 집 냉난방" },
  { slug: "home-appliances-small-best-food-disposer", categoryKey: "products-home-appliances-small", shortLabel: "1인 음식물처리기" },
  { slug: "home-appliances-small-best-blender", categoryKey: "products-home-appliances-small", shortLabel: "초고속 믹서기" },
  { slug: "home-appliances-major-best-dishwasher", categoryKey: "products-home-appliances-major", shortLabel: "12인용 식기세척기" },
  { slug: "home-appliances-major-transactional-air-conditioner", categoryKey: "products-home-appliances-major", shortLabel: "원룸 벽걸이 에어컨" },
  { slug: "home-vacuums-best-robot-vacuum", categoryKey: "products-home-vacuums", shortLabel: "올인원 로봇청소기" },
];

export const ROOM_BASELINES = [
  { id: "bedroom-night", label: "심야 침실", estimatedDb: 32, note: "창문 닫은 야간 원룸·침실 추정치" },
  { id: "studio-evening", label: "일반 원룸", estimatedDb: 38, note: "저녁 실내 생활 배경음 추정치" },
  { id: "living-day", label: "주간 거실", estimatedDb: 45, note: "낮 시간 도로·생활음 유입 거실 추정치" },
] as const;

export const APPLIANCE_CATALOG: ApplianceSpecEntry[] = [
  {
    slug: "xiaomi-purifier-4-lite",
    entityId: "9d7eb933-5045-4017-99e2-de35ff00a997",
    entitySlug: "샤오미-스마트-4-라이트",
    name: "샤오미 스마트 공기청정기 4 라이트",
    shortName: "샤오미 4 라이트",
    categoryKey: "products-home-air",
    deviceType: "공기청정기",
    primaryQuestionSlug: "air-purifiers-offer-value-money-ko",
    relatedQuestionSlugs: ["air-purifiers-home-use-ko", "air-purifiers-offer-value-money-ko"],
    matchKeywords: ["샤오미", "4 라이트", "스마트 4"],
    minDb: 33.4,
    minModeLabel: "야간(수면) 모드",
    maxDb: 61.0,
    maxModeLabel: "최대 풍량 가동",
    demoFallbackMaxDb: 61.0,
    specStatus: "GAP_VERIFIED",
    specNote: "샤오미 공식 사양표에 야간 모드 33.4 dB(A)와 최대 풍량 ≤61 dB(A)가 함께 기재돼 있습니다.",
    specSourceName: "Xiaomi 공식 스펙 (mi.com)",
    specSourceUrl: "https://www.mi.com/global/product/xiaomi-smart-air-purifier-4-lite/specs/",
    soundProfile: "fan",
    typicalUsageContext: "미세먼지 나쁨 날 자동 모드에서 풍량이 최대 가까이 올라갈 때",
  },
  {
    slug: "winix-zero-s",
    entityId: "08b29feb-f7ea-4cef-8ff9-8b5755f7a0cb",
    entitySlug: "위닉스-제로-s",
    name: "위닉스 제로 S",
    shortName: "위닉스 제로 S",
    categoryKey: "products-home-air",
    deviceType: "공기청정기",
    primaryQuestionSlug: "air-purifiers-home-use-ko",
    relatedQuestionSlugs: ["air-purifiers-home-use-ko", "air-purifiers-offer-value-money-ko"],
    matchKeywords: ["위닉스 제로", "제로 S", "ZERO S"],
    minDb: 26.0,
    minModeLabel: "수면(약풍) 모드",
    maxDb: 49.1,
    maxModeLabel: "터보 모드 (CA 인증)",
    demoFallbackMaxDb: 49.1,
    specStatus: "GAP_VERIFIED",
    specNote: "한국공기청정협회 CA 인증 기준 수면 26 dB, 터보 최대 풍량 49.1 dB가 확인됩니다.",
    specSourceName: "위닉스 공식 · CA 인증 사양",
    specSourceUrl: "https://www.winix.com/",
    soundProfile: "fan",
    typicalUsageContext: "요리 직후나 환기 후 터보 청정이 켜질 때",
  },
  {
    slug: "vornado-633dc",
    entityId: "4ca5861d-cc4a-4563-8419-76d81a1bc7ee",
    entitySlug: "보네이도-633dc",
    name: "보네이도 633DC",
    shortName: "보네이도 633DC",
    categoryKey: "products-home-air",
    deviceType: "에어서큘레이터",
    primaryQuestionSlug: "home-air-best-fan",
    relatedQuestionSlugs: ["home-air-best-fan"],
    matchKeywords: ["보네이도", "633DC"],
    minDb: 32.0,
    minModeLabel: "최저 풍속",
    maxDb: 60.0,
    maxModeLabel: "최대 풍속",
    demoFallbackMaxDb: 60.0,
    specStatus: "GAP_VERIFIED",
    specNote: "보네이도 공식 스펙 기준 최저 32 dB에서 최대 풍속 60 dB까지 폭이 +28 dB 벌어집니다.",
    specSourceName: "Vornado 공식 제품 스펙",
    specSourceUrl: "https://www.vornado.com/",
    soundProfile: "fan",
    typicalUsageContext: "에어컨 냉기를 방 끝까지 순환시키려고 풍속을 최대로 올릴 때",
  },
  {
    slug: "roborock-s10-maxv-ultra",
    entityId: "b1e00c62-180d-4eb2-a46b-cb26f3a29d6b",
    entitySlug: "로보락-s10-maxv-ultra",
    name: "로보락 S10 MaxV Ultra",
    shortName: "로보락 S10 MaxV",
    categoryKey: "products-home-vacuums",
    deviceType: "로봇청소기",
    primaryQuestionSlug: "home-vacuums-best-robot-vacuum",
    relatedQuestionSlugs: ["home-vacuums-best-robot-vacuum"],
    matchKeywords: ["로보락", "S10", "MaxV"],
    minDb: 45.0,
    minModeLabel: "도크 온풍 건조 (≤45 dB)",
    maxDb: 72.0,
    maxModeLabel: "도크 자동 먼지비움 (약 72 dB)",
    demoFallbackMaxDb: 72.0,
    specStatus: "GAP_VERIFIED",
    specNote: "로보락 공식 사양 기준 도크 온풍 건조 ≤45 dB, 균형 흡입 약 63 dB, 도크 먼지비움 시 약 72 dB(A)에 달합니다.",
    specSourceName: "Roborock 공식 사양 (roborock.com)",
    specSourceUrl: "https://kr.roborock.com/",
    soundProfile: "vacuum",
    typicalUsageContext: "청소를 마치고 스테이션에서 먼지통을 자동 흡입 비움할 때",
  },
  {
    slug: "paseco-window-ac",
    entityId: "90b386bb-02ea-4581-b180-0c3a25feb532",
    entitySlug: "파세코",
    name: "파세코 창문형 에어컨",
    shortName: "파세코 창문형",
    categoryKey: "products-home-air",
    deviceType: "창문형 에어컨",
    primaryQuestionSlug: "home-air-best-portable",
    relatedQuestionSlugs: ["home-air-best-portable", "heating-cooling-appliances-small-homes-ko"],
    matchKeywords: ["파세코"],
    minDb: 34.3,
    minModeLabel: "취침 정음 모드",
    maxDb: 50.0,
    maxModeLabel: "강풍 냉방 (컴프레서 가동)",
    demoFallbackMaxDb: 50.0,
    specStatus: "GAP_VERIFIED",
    specNote: "듀얼인버터 라인업 기준 취침 정음 34.3~35.4 dB 안내 대비, 일반 강풍 냉방 가동 시 약 50 dB 수준입니다.",
    specSourceName: "파세코 듀얼인버터 공식 발표 자료",
    specSourceUrl: "https://www.paseco.co.kr/",
    soundProfile: "compressor",
    typicalUsageContext: "한여름 열대야에 실내 온도를 빠르게 내리려 강풍 냉방을 켤 때",
  },
  {
    slug: "lg-dios-dishwasher-12",
    entityId: "7745c9de-6a08-43e1-8a22-38c4ae435643",
    entitySlug: "lg-디오스-오브제컬렉션-12인용-식기세척기",
    name: "LG 디오스 오브제컬렉션 12인용 식기세척기",
    shortName: "LG 디오스 식세기",
    categoryKey: "products-home-appliances-major",
    deviceType: "식기세척기",
    primaryQuestionSlug: "home-appliances-major-best-dishwasher",
    relatedQuestionSlugs: ["home-appliances-major-best-dishwasher"],
    matchKeywords: ["LG 디오스", "디오스", "식기세척기"],
    minDb: 31.0,
    minModeLabel: "야간조용+ 코스 (표준 대비 -3 dB)",
    maxDb: 34.0,
    maxModeLabel: "표준 코스 (TUV 인증 공식 스펙)",
    demoFallbackMaxDb: 34.0,
    specStatus: "LOW_GAP_HONEST",
    specNote: "표준 코스 34 dB를 TUV 인증으로 공식 표기하고 야간조용+에서 3 dB 추가 저감하는 정직 저소음 대조군입니다.",
    specSourceName: "LG전자 공식 · TUV 인증",
    specSourceUrl: "https://www.lge.co.kr/",
    soundProfile: "disposer",
    typicalUsageContext: "저녁 식사 후 표준 코스로 세척할 때 (실제 표준 소음이 34 dB로 낮음)",
  },
  {
    slug: "minix-the-flender-pro",
    entityId: "abd30b40-c4a5-4881-a80c-7654537f9946",
    entitySlug: "미닉스-더-플렌더-pro",
    name: "미닉스 더 플렌더 PRO",
    shortName: "미닉스 플렌더 PRO",
    categoryKey: "products-home-appliances-small",
    deviceType: "음식물처리기",
    primaryQuestionSlug: "home-appliances-small-best-food-disposer",
    relatedQuestionSlugs: ["home-appliances-small-best-food-disposer"],
    matchKeywords: ["미닉스", "더 플렌더", "플렌더 PRO"],
    minDb: 19.9,
    minModeLabel: "공식 표기 최저 소음",
    maxDb: null,
    maxModeLabel: "건조·분쇄 최대 가동 (공식 미표기)",
    demoFallbackMaxDb: 48.0,
    specStatus: "MAX_UNPUBLISHED",
    specNote: "AI 답변 대부분이 19.9 dB를 그대로 인용하지만, 제조사 상세 스펙에는 건조·분쇄 최대 소음 dB가 기재돼 있지 않습니다.",
    specSourceName: "미닉스 공식 상품 사양 확인",
    specSourceUrl: "https://minix.life/",
    soundProfile: "disposer",
    typicalUsageContext: "밤에 음식물을 넣고 열풍 건조와 분쇄 칼날이 돌아갈 때",
  },
  {
    slug: "lg-puricare-360-hit",
    entityId: "f17c01f1-7c4a-46f4-9007-cf18419de259",
    entitySlug: "lg-퓨리케어-360-hit",
    name: "LG 퓨리케어 360° Hit",
    shortName: "LG 퓨리케어 Hit",
    categoryKey: "products-home-air",
    deviceType: "공기청정기",
    primaryQuestionSlug: "air-purifiers-home-use-ko",
    relatedQuestionSlugs: ["air-purifiers-home-use-ko", "air-purifiers-offer-value-money-ko"],
    matchKeywords: ["퓨리케어", "360° Hit", "360 Hit"],
    minDb: 21.0,
    minModeLabel: "취침 모드 (약 21 dB)",
    maxDb: null,
    maxModeLabel: "터보 최대 풍량 (공식 미표기 · CA 상한 55 dB 이하)",
    demoFallbackMaxDb: 52.0,
    specStatus: "MAX_UNPUBLISHED",
    specNote: "공식 안내에는 취침 약 21 dB가 강조되지만, 터보(최대 풍량) 단독 공식 dB 수치는 사양표에 미기재 상태입니다.",
    specSourceName: "LG전자 공식 제품 사양 (lge.co.kr)",
    specSourceUrl: "https://www.lge.co.kr/",
    soundProfile: "fan",
    typicalUsageContext: "초미세먼지 센서가 빨간불로 바뀌어 터보 팬이 작동할 때",
  },
  {
    slug: "lg-whisen-dualhose-pq08",
    entityId: "83cdd984-2581-44ac-952f-2fef07cef68a",
    entitySlug: "lg-휘센-오브제컬렉션-듀얼호스-pq08fdban",
    name: "LG 휘센 오브제컬렉션 듀얼호스 PQ08FDBAN",
    shortName: "LG 듀얼호스 PQ08",
    categoryKey: "products-home-air",
    deviceType: "이동식 에어컨",
    primaryQuestionSlug: "home-air-transactional-portable",
    relatedQuestionSlugs: ["home-air-transactional-portable"],
    matchKeywords: ["PQ08FDBAN", "듀얼호스", "LG 휘센"],
    minDb: 38.0,
    minModeLabel: "저소음(정음) 최저",
    maxDb: null,
    maxModeLabel: "최대 냉방 가동 (공식 미표기)",
    demoFallbackMaxDb: 54.0,
    specStatus: "MAX_UNPUBLISHED",
    specNote: "AI 답변이 '이동식 최저 38 dB'를 반복 인용하지만, 컴프레서 최대 냉방 시 공식 dB 수치는 제조사 사양표에 없습니다.",
    specSourceName: "LG전자 공식 사양 (lge.co.kr)",
    specSourceUrl: "https://www.lge.co.kr/",
    soundProfile: "compressor",
    typicalUsageContext: "실내 본체 컴프레서가 한여름 최대 출력으로 돌아갈 때",
  },
  {
    slug: "shinil-s11-circulator",
    entityId: "7ff98f81-e6a7-4b65-b776-213ac3ce3e41",
    entitySlug: "신일-s11-bldc-프리미엄-에어-서큘레이터",
    name: "신일 S11 BLDC 프리미엄 에어 서큘레이터",
    shortName: "신일 S11 BLDC",
    categoryKey: "products-home-air",
    deviceType: "에어서큘레이터",
    primaryQuestionSlug: "home-air-best-fan",
    relatedQuestionSlugs: ["home-air-best-fan"],
    matchKeywords: ["신일", "S11", "BLDC"],
    minDb: 18.5,
    minModeLabel: "초미풍 1단 공식 최저",
    maxDb: null,
    maxModeLabel: "터보 최고 단수 (공식 미표기)",
    demoFallbackMaxDb: 54.0,
    specStatus: "MAX_UNPUBLISHED",
    specNote: "초미풍 1단 18.5 dB는 크게 홍보되지만, 최고 단수(터보풍) 소음 dB는 공식 사양표에 고정 표기되지 않았습니다.",
    specSourceName: "신일전자 BLDC 사양 확인",
    specSourceUrl: "https://www.shinil.co.kr/",
    soundProfile: "fan",
    typicalUsageContext: "여름 낮 12~16단 터보풍으로 방 공기를 순환할 때",
  },
  {
    slug: "winix-dehumidifier",
    entityId: "66f236fa-78c8-4682-9788-9d63d4f88970",
    entitySlug: "위닉스",
    name: "위닉스 뽀송 인버터 제습기",
    shortName: "위닉스 제습기",
    categoryKey: "products-home-air",
    deviceType: "제습기",
    primaryQuestionSlug: "home-air-best-humidity",
    relatedQuestionSlugs: ["home-air-best-humidity"],
    matchKeywords: ["위닉스", "뽀송"],
    minDb: 33.5,
    minModeLabel: "인버터 저소음 모드",
    maxDb: null,
    maxModeLabel: "고속·연속 제습 (공식 미표기)",
    demoFallbackMaxDb: 52.0,
    specStatus: "MAX_UNPUBLISHED",
    specNote: "저소음 모드 33.5 dB는 안내되지만 장마철 고속·의류건조 운전 시 공식 최대 dB는 사양표에서 빠져 있습니다.",
    specSourceName: "위닉스 제습기 공식 사양",
    specSourceUrl: "https://www.winix.com/",
    soundProfile: "compressor",
    typicalUsageContext: "장마철 빨래 건조나 연속 제습으로 컴프레서가 풀가동할 때",
  },
  {
    slug: "samsung-bespoke-cube-air",
    entityId: "847417f5-06a7-45d6-8604-e33a05f02f71",
    entitySlug: "삼성-비스포크-큐브-air-인피니트-라인",
    name: "삼성 비스포크 큐브 Air 인피니트 라인",
    shortName: "삼성 큐브 Air",
    categoryKey: "products-home-air",
    deviceType: "공기청정기",
    primaryQuestionSlug: "air-purifiers-home-use-ko",
    relatedQuestionSlugs: ["air-purifiers-home-use-ko"],
    matchKeywords: ["비스포크 큐브", "큐브 Air", "인피니트"],
    minDb: 20.0,
    minModeLabel: "무풍 청정 모드 (약 20 dB)",
    maxDb: null,
    maxModeLabel: "강풍·터보 가동 (공식 미표기)",
    demoFallbackMaxDb: 50.0,
    specStatus: "MAX_UNPUBLISHED",
    specNote: "무풍 약 20 dB는 안내되지만 모드·단수별 최대 풍량 dB 수치는 삼성 공식 스펙표에 명시돼 있지 않습니다.",
    specSourceName: "삼성전자 공식 (samsung.com)",
    specSourceUrl: "https://www.samsung.com/sec/",
    soundProfile: "fan",
    typicalUsageContext: "미세먼지가 높아져 무풍이 해제되고 강풍 청정으로 전환될 때",
  },
  {
    slug: "samsung-bluesky-3100",
    entityId: "2e2ad8ac-617a-4e41-97a4-eb21eac38f79",
    entitySlug: "삼성전자-블루스카이-3100",
    name: "삼성전자 블루스카이 3100",
    shortName: "블루스카이 3100",
    categoryKey: "products-home-air",
    deviceType: "공기청정기",
    primaryQuestionSlug: "air-purifiers-home-use-ko",
    relatedQuestionSlugs: ["air-purifiers-home-use-ko", "air-purifiers-offer-value-money-ko"],
    matchKeywords: ["블루스카이 3100", "블루스카이"],
    minDb: null,
    minModeLabel: "취침 모드 (공식 미표기)",
    maxDb: null,
    maxModeLabel: "최대 풍량 (공식 미표기)",
    demoFallbackMaxDb: 48.0,
    specStatus: "BOTH_UNPUBLISHED",
    specNote: "AI 답변 6편에서 '조용하다'고 추천되지만, 제조사 공식 사양표와 매뉴얼에 최저·최대 dB 수치가 모두 기재돼 있지 않습니다.",
    specSourceName: "삼성전자 공식 사양표 확인",
    specSourceUrl: "https://www.samsung.com/sec/",
    soundProfile: "fan",
    typicalUsageContext: "구매 전 dB 수치를 확인할 수 없어 판매처·고객센터 문의가 필요한 사례",
  },
  {
    slug: "voar-aerosen-portable-ac",
    entityId: "95051aed-e8a3-47cb-ae5a-2387b1557fa1",
    entitySlug: "보아르-에어로센-이동식-에어컨",
    name: "보아르 에어로센 이동식 에어컨",
    shortName: "보아르 에어로센",
    categoryKey: "products-home-air",
    deviceType: "이동식 에어컨",
    primaryQuestionSlug: "home-air-transactional-portable",
    relatedQuestionSlugs: ["home-air-transactional-portable"],
    matchKeywords: ["보아르", "에어로센"],
    minDb: null,
    minModeLabel: "저소음 모드 (공식 미표기)",
    maxDb: null,
    maxModeLabel: "냉방 가동 (공식 미표기)",
    demoFallbackMaxDb: 58.0,
    specStatus: "BOTH_UNPUBLISHED",
    specNote: "일체형 이동식 에어컨이지만 제조사 공식 스펙표에 취침·최대 냉방 dB 수치가 고정 공지돼 있지 않습니다.",
    specSourceName: "보아르 공식 사양 확인",
    specSourceUrl: "https://voar.co.kr/",
    soundProfile: "compressor",
    typicalUsageContext: "원룸 바닥에 두고 호스를 연결해 여름밤 냉방을 켤 때",
  },
];

export function getApplianceBySlug(slug: string): ApplianceSpecEntry | undefined {
  return APPLIANCE_CATALOG.find((item) => item.slug === slug || item.entitySlug === slug);
}

export function getCategoryConfig(key: string): AuditedCategoryConfig | undefined {
  return AUDITED_CATEGORIES.find((c) => c.key === key);
}

export function buildSellerInquiryMessage(appliance: ApplianceSpecEntry, aiQuotedDb: number | null): string {
  const aiLine =
    aiQuotedDb !== null
      ? `AI 추천이나 안내 문구에서는 최저 ${aiQuotedDb}dB 수준으로 소개되는데,`
      : `AI 추천에서 조용하다고 소개되는데 상품 상세페이지에 정확한 소음(dB) 표기가 보이지 않아 문의드립니다.`;
  return [
    `[${appliance.name} 실제 가동 소음(dB) 문의]`,
    `안녕하세요. ${appliance.name} 구매를 검토 중입니다.`,
    aiLine,
    `취침/최저 모드가 아니라 실제 일상에서 쓰는 표준 모드와 최대(${appliance.maxModeLabel.replace(/\s*\(.*?\)/g, "")}) 가동 시 공식 측정 소음(dB)과 측정 거리(예: 1m)를 알려주실 수 있을까요?`,
    `원룸·침실 야간 사용 여부를 결정하려 합니다. 감사합니다.`,
  ].join("\n");
}
