import "server-only";
import {
  APPLIANCE_CATALOG,
  AUDITED_CATEGORIES,
  AUDITED_QUESTIONS,
  type ApplianceSpecEntry,
  type AuditedCategoryConfig,
} from "./appliances";
import {
  computeAcousticPowerRatio,
  computePerceivedLoudnessRatio,
  parseAiResponseForNoise,
  type ClaimStatus,
  type ParsedAiTapeStrip,
} from "./claimParser";
import {
  fetchAllCategoriesKo,
  fetchCategoryQuestions,
  fetchCategoryRankings,
  fetchEntityOverview,
  fetchQuestionResults,
  getGenRankCacheStats,
  getLatestCompletedRun,
  type GenRankCategoryQuestion,
  type GenRankCategoryRankingsResponse,
  type GenRankEntityOverviewResponse,
  type GenRankQuestionResultsResponse,
  type GenRankRun,
} from "./genrank";

export interface AuditedApplianceItem {
  spec: ApplianceSpecEntry;
  categoryRank: number | null;
  categoryScore: number | null;
  categoryTotal: number | null;
  questionMentionCount: number;
  quietClaimCount: number;
  noNumberClaimCount: number;
  lowModeClaimCount: number;
  primaryTape: ParsedAiTapeStrip | null;
  tapes: ParsedAiTapeStrip[];
  aiLowestQuotedDb: number | null;
  aiHighestQuotedDb: number | null;
  /** Exact psychoacoustic loudness ratio using verified specs (or AI low -> verified max) */
  perceivedLoudnessRatio: number | null;
  acousticPowerRatio: number | null;
  dbGap: number | null;
}

export interface AuditedQuestionSummary {
  slug: string;
  categoryKey: string;
  shortLabel: string;
  text: string;
  weekStart: string;
  totalAnswers: number;
  quietClaimAnswers: number;
  noNumberQuietAnswers: number;
  dbMentionAnswers: number;
  totalDbMentions: number;
  lowModeDbMentions: number;
  lowestDbCited: number | null;
  tapes: ParsedAiTapeStrip[];
}

export interface AuditAggregateStats {
  totalQuestions: number;
  totalAnswers: number;
  quietClaimAnswers: number;
  quietClaimPct: number;
  noNumberQuietAnswers: number;
  noNumberQuietPct: number;
  answersWithAnyDb: number;
  totalDbMentions: number;
  lowModeDbMentions: number;
  lowModeDbMentionsPct: number;
  verifiedGapProducts: number;
  unpublishedMaxProducts: number;
}

export interface HomeAuditPayload {
  run: GenRankRun;
  weekStart: string;
  stale: boolean;
  stats: AuditAggregateStats;
  appliances: AuditedApplianceItem[];
  questions: AuditedQuestionSummary[];
  categories: {
    config: AuditedCategoryConfig;
    totalBrands: number;
    questionCount: number;
    quietClaimAnswers: number;
    noNumberQuietAnswers: number;
  }[];
}

async function mapChunked<T, R>(items: T[], chunkSize: number, delayMs: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    const slice = items.slice(i, i + chunkSize);
    const chunkResults = await Promise.all(slice.map(fn));
    out.push(...chunkResults);
    if (i + chunkSize < items.length && delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  return out;
}

function sortTapesBySignal(tapes: ParsedAiTapeStrip[]): ParsedAiTapeStrip[] {
  const order: Record<ClaimStatus, number> = {
    NO_NUMBER: 0,
    LOW_MODE_ONLY: 1,
    OPERATING_NUMBER: 2,
    NO_QUIET_CLAIM: 3,
  };
  return [...tapes].sort((a, b) => {
    const rankDiff = order[a.status] - order[b.status];
    if (rankDiff !== 0) return rankDiff;
    return (a.matchedEntityRank ?? 99) - (b.matchedEntityRank ?? 99);
  });
}

function pickPrimaryTape(tapes: ParsedAiTapeStrip[]): ParsedAiTapeStrip | null {
  if (tapes.length === 0) return null;
  return sortTapesBySignal(tapes)[0];
}

function buildQuestionSummary(
  cfg: { slug: string; categoryKey: string; shortLabel: string },
  res: GenRankQuestionResultsResponse
): AuditedQuestionSummary {
  const modelMap = new Map(res.models.map((m) => [m.model_id, m]));
  const tapes: ParsedAiTapeStrip[] = (res.responses || []).map((r) => {
    const mInfo = modelMap.get(r.model_id);
    return parseAiResponseForNoise({
      responseText: r.response_text || "",
      questionSlug: res.question.slug,
      questionText: res.question.text,
      modelId: r.model_id,
      modelName: mInfo?.name || r.model_id,
      provider: mInfo?.provider || "AI",
      weekStart: res.week_start,
      citationCount: r.citations?.length ?? 0,
    });
  });

  const quietClaimAnswers = tapes.filter((t) => t.hasQuietClaim).length;
  const noNumberQuietAnswers = tapes.filter((t) => t.status === "NO_NUMBER").length;
  const dbMentionAnswers = tapes.filter((t) => t.dbMentions.length > 0).length;
  const allMentions = tapes.flatMap((t) => t.dbMentions);
  const lowModeDbMentions = allMentions.filter((m) => m.isLowCondition).length;
  const lowestDbCited = allMentions.length > 0 ? Math.min(...allMentions.map((m) => m.value)) : null;

  return {
    slug: res.question.slug,
    categoryKey: cfg.categoryKey,
    shortLabel: cfg.shortLabel,
    text: res.question.text,
    weekStart: res.week_start,
    totalAnswers: tapes.length,
    quietClaimAnswers,
    noNumberQuietAnswers,
    dbMentionAnswers,
    totalDbMentions: allMentions.length,
    lowModeDbMentions,
    lowestDbCited,
    tapes,
  };
}

export async function buildHomeAuditData(): Promise<HomeAuditPayload> {
  // 1) Fetch latest weekly run ONCE first so all subsequent cachedByRun calls share run.id
  const run = await getLatestCompletedRun();

  // 2) Fetch 4 category rankings in 2 gentle chunks
  const rankingWrapped = await mapChunked(AUDITED_CATEGORIES, 2, 220, async (c) => ({
    key: c.key,
    res: await fetchCategoryRankings(c.key, 25),
  }));
  const rankingsMap = new Map<string, GenRankCategoryRankingsResponse>();
  let anyStale = false;
  for (const item of rankingWrapped) {
    rankingsMap.set(item.key, item.res.data);
    if (item.res.stale) anyStale = true;
  }

  // 3) Fetch 12 live Korean appliance questions in chunks of 3 (260ms spacing -> respects 30 req/min burst cap!)
  const questionWrapped = await mapChunked(AUDITED_QUESTIONS, 3, 260, async (q) => ({
    cfg: q,
    res: await fetchQuestionResults(q.slug),
  }));

  const rawQuestionMap = new Map<string, GenRankQuestionResultsResponse>();
  const questionSummaries: AuditedQuestionSummary[] = [];
  for (const item of questionWrapped) {
    if (item.res.stale) anyStale = true;
    rawQuestionMap.set(item.cfg.slug, item.res.data);
    questionSummaries.push(buildQuestionSummary(item.cfg, item.res.data));
  }

  // 4) Compute strict answer-level vs dB-mention-level denominator stats (never conflating them!)
  const totalAnswers = questionSummaries.reduce((acc, q) => acc + q.totalAnswers, 0);
  const quietClaimAnswers = questionSummaries.reduce((acc, q) => acc + q.quietClaimAnswers, 0);
  const noNumberQuietAnswers = questionSummaries.reduce((acc, q) => acc + q.noNumberQuietAnswers, 0);
  const answersWithAnyDb = questionSummaries.reduce((acc, q) => acc + q.dbMentionAnswers, 0);
  const totalDbMentions = questionSummaries.reduce((acc, q) => acc + q.totalDbMentions, 0);
  const lowModeDbMentions = questionSummaries.reduce((acc, q) => acc + q.lowModeDbMentions, 0);

  // 5) Attach live parsed AI tape strips to each curated appliance
  const appliances: AuditedApplianceItem[] = APPLIANCE_CATALOG.map((spec) => {
    const catRankData = rankingsMap.get(spec.categoryKey);
    const rankMatch = catRankData?.rankings.find(
      (r) => r.id === spec.entityId || r.slug === spec.entitySlug || r.name === spec.name
    );

    const matchedTapes: ParsedAiTapeStrip[] = [];
    for (const qSlug of spec.relatedQuestionSlugs) {
      const qData = rawQuestionMap.get(qSlug);
      if (!qData) continue;
      const modelMap = new Map(qData.models.map((m) => [m.model_id, m]));
      for (const r of qData.responses || []) {
        const matchedEnt = (r.entities || []).find(
          (e) =>
            e.id === spec.entityId ||
            e.slug === spec.entitySlug ||
            spec.matchKeywords.some((kw) => e.name.toLowerCase().includes(kw.toLowerCase()))
        );
        const textMentionsKeyword =
          !matchedEnt &&
          Boolean(r.response_text) &&
          spec.matchKeywords.some((kw) => (r.response_text || "").toLowerCase().includes(kw.toLowerCase()));

        if (matchedEnt || textMentionsKeyword) {
          const mInfo = modelMap.get(r.model_id);
          matchedTapes.push(
            parseAiResponseForNoise({
              responseText: r.response_text || "",
              questionSlug: qData.question.slug,
              questionText: qData.question.text,
              modelId: r.model_id,
              modelName: mInfo?.name || r.model_id,
              provider: mInfo?.provider || "AI",
              weekStart: qData.week_start,
              entityKeywords: [spec.name, ...spec.matchKeywords],
              matchedEntityRank: matchedEnt?.rank ?? null,
              citationCount: r.citations?.length ?? 0,
            })
          );
        }
      }
    }

    // If a product wasn't explicitly named in this week's slice, show its primary category question responses honestly
    const fallbackQ = rawQuestionMap.get(spec.primaryQuestionSlug);
    const effectiveTapes =
      matchedTapes.length > 0
        ? matchedTapes
        : (fallbackQ?.responses || []).slice(0, 3).map((r) => {
            const mInfo = fallbackQ?.models.find((m) => m.model_id === r.model_id);
            return parseAiResponseForNoise({
              responseText: r.response_text || "",
              questionSlug: fallbackQ!.question.slug,
              questionText: fallbackQ!.question.text,
              modelId: r.model_id,
              modelName: mInfo?.name || r.model_id,
              provider: mInfo?.provider || "AI",
              weekStart: fallbackQ!.week_start,
              citationCount: r.citations?.length ?? 0,
            });
          });

    const sortedTapes = sortTapesBySignal(effectiveTapes);
    const quotedValues = sortedTapes
      .flatMap((t) => t.dbMentions.map((m) => m.value))
      .filter((v) => Number.isFinite(v));
    const aiLowestQuotedDb = quotedValues.length > 0 ? Math.min(...quotedValues) : null;
    const aiHighestQuotedDb = quotedValues.length > 0 ? Math.max(...quotedValues) : null;

    // Gap calculation uses ONLY verified official numbers (never demoFallbackMaxDb!)
    const baseLowForGap = spec.minDb ?? aiLowestQuotedDb;
    const dbGap =
      spec.maxDb !== null && baseLowForGap !== null && spec.maxDb > baseLowForGap
        ? Number((spec.maxDb - baseLowForGap).toFixed(1))
        : null;
    const perceivedLoudnessRatio = computePerceivedLoudnessRatio(baseLowForGap, spec.maxDb);
    const acousticPowerRatio = computeAcousticPowerRatio(baseLowForGap, spec.maxDb);

    return {
      spec,
      categoryRank: rankMatch?.rank ?? null,
      categoryScore: rankMatch?.score ?? null,
      categoryTotal: catRankData?.total ?? null,
      questionMentionCount: matchedTapes.length,
      quietClaimCount: sortedTapes.filter((t) => t.hasQuietClaim).length,
      noNumberClaimCount: sortedTapes.filter((t) => t.status === "NO_NUMBER").length,
      lowModeClaimCount: sortedTapes.filter((t) => t.status === "LOW_MODE_ONLY").length,
      primaryTape: pickPrimaryTape(sortedTapes),
      tapes: sortedTapes,
      aiLowestQuotedDb,
      aiHighestQuotedDb,
      perceivedLoudnessRatio,
      acousticPowerRatio,
      dbGap,
    };
  });

  const categories = AUDITED_CATEGORIES.map((config) => {
    const rData = rankingsMap.get(config.key);
    const catQs = questionSummaries.filter((q) => q.categoryKey === config.key);
    return {
      config,
      totalBrands: rData?.total ?? 0,
      questionCount: catQs.length,
      quietClaimAnswers: catQs.reduce((a, q) => a + q.quietClaimAnswers, 0),
      noNumberQuietAnswers: catQs.reduce((a, q) => a + q.noNumberQuietAnswers, 0),
    };
  });

  return {
    run,
    weekStart: run.week_start,
    stale: anyStale,
    stats: {
      totalQuestions: questionSummaries.length,
      totalAnswers,
      quietClaimAnswers,
      quietClaimPct: totalAnswers > 0 ? Math.round((quietClaimAnswers / totalAnswers) * 100) : 0,
      noNumberQuietAnswers,
      noNumberQuietPct: quietClaimAnswers > 0 ? Math.round((noNumberQuietAnswers / quietClaimAnswers) * 100) : 0,
      answersWithAnyDb,
      totalDbMentions,
      lowModeDbMentions,
      lowModeDbMentionsPct: totalDbMentions > 0 ? Math.round((lowModeDbMentions / totalDbMentions) * 100) : 0,
      verifiedGapProducts: appliances.filter((a) => a.spec.specStatus === "GAP_VERIFIED").length,
      unpublishedMaxProducts: appliances.filter(
        (a) => a.spec.specStatus === "MAX_UNPUBLISHED" || a.spec.specStatus === "BOTH_UNPUBLISHED"
      ).length,
    },
    appliances,
    questions: questionSummaries,
    categories,
  };
}

export async function buildApplianceDetail(slug: string): Promise<{
  item: AuditedApplianceItem;
  overview: GenRankEntityOverviewResponse | null;
  alternatives: AuditedApplianceItem[];
  run: GenRankRun;
  weekStart: string;
} | null> {
  const home = await buildHomeAuditData();
  const item = home.appliances.find((a) => a.spec.slug === slug || a.spec.entitySlug === slug);
  if (!item) return null;

  let overview: GenRankEntityOverviewResponse | null = null;
  try {
    const ov = await fetchEntityOverview(item.spec.entityId);
    overview = ov.data;
  } catch {
    // Some long-tail entities may not return overview; graceful null
    overview = null;
  }

  const alternatives = home.appliances.filter(
    (a) => a.spec.slug !== item.spec.slug && (a.spec.deviceType === item.spec.deviceType || a.spec.categoryKey === item.spec.categoryKey)
  );

  return {
    item,
    overview,
    alternatives,
    run: home.run,
    weekStart: home.weekStart,
  };
}

export async function buildCategoryDetail(key: string): Promise<{
  config: AuditedCategoryConfig;
  rankings: GenRankCategoryRankingsResponse;
  categoryQuestions: GenRankCategoryQuestion[];
  auditedQuestions: AuditedQuestionSummary[];
  appliances: AuditedApplianceItem[];
  run: GenRankRun;
  weekStart: string;
} | null> {
  const config = AUDITED_CATEGORIES.find((c) => c.key === key);
  if (!config) return null;

  const home = await buildHomeAuditData();
  const [rankingsWrap, catQWrap] = await Promise.all([
    fetchCategoryRankings(key, 25),
    fetchCategoryQuestions(key, 12),
  ]);

  return {
    config,
    rankings: rankingsWrap.data,
    categoryQuestions: catQWrap.data.questions || [],
    auditedQuestions: home.questions.filter((q) => q.categoryKey === key),
    appliances: home.appliances.filter((a) => a.spec.categoryKey === key),
    run: home.run,
    weekStart: home.weekStart,
  };
}

export async function buildQuestionDetail(slug: string): Promise<{
  summary: AuditedQuestionSummary;
  raw: GenRankQuestionResultsResponse;
  relatedAppliances: AuditedApplianceItem[];
  run: GenRankRun;
  weekStart: string;
} | null> {
  const cfg = AUDITED_QUESTIONS.find((q) => q.slug === slug);
  const home = await buildHomeAuditData();
  const res = await fetchQuestionResults(slug);
  const summary = buildQuestionSummary(
    cfg ?? { slug, categoryKey: "products-home-air", shortLabel: res.data.question.text.slice(0, 14) },
    res.data
  );

  const mentionedEntityIds = new Set(
    (res.data.responses || []).flatMap((r) => (r.entities || []).map((e) => e.id))
  );
  const relatedAppliances = home.appliances.filter(
    (a) => a.spec.relatedQuestionSlugs.includes(slug) || mentionedEntityIds.has(a.spec.entityId)
  );

  return {
    summary,
    raw: res.data,
    relatedAppliances,
    run: home.run,
    weekStart: home.weekStart,
  };
}

export async function buildMethodologyData() {
  const [run, allCatsWrap, home] = await Promise.all([
    getLatestCompletedRun(),
    fetchAllCategoriesKo(),
    buildHomeAuditData(),
  ]);
  return {
    run,
    totalKoCategories: allCatsWrap.data.total,
    stats: home.stats,
    cacheStats: getGenRankCacheStats(),
  };
}
