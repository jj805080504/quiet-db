export type ClaimStatus = "NO_NUMBER" | "LOW_MODE_ONLY" | "OPERATING_NUMBER" | "NO_QUIET_CLAIM";

export interface ParsedDbMention {
  value: number;
  raw: string;
  isLowCondition: boolean;
  isBelowLegalNight40: boolean;
  excerpt: string;
}

export interface ParsedAiTapeStrip {
  questionSlug: string;
  questionText: string;
  modelId: string;
  modelName: string;
  provider: string;
  weekStart: string;
  hasQuietClaim: boolean;
  quietPhrase: string | null;
  hasLoudWarning: boolean;
  loudWarningPhrase: string | null;
  loudWarningExcerpt: string | null;
  dbMentions: ParsedDbMention[];
  quotedDb: number | null;
  status: ClaimStatus;
  quoteExcerpt: string;
  matchedEntityRank: number | null;
  citationCount: number;
}

const QUIET_RE =
  /(극저소음|초저소음|저소음|정숙|조용한|조용하|조용해|조용함|무소음|소음이\s*적|소음\s*걱정|도서관\s*수준|취침\s*모드|정음\s*모드|수면\s*모드)/;
const LOUD_WARN_RE =
  /(소음이\s*크|소음이\s*큰|소음이\s*있|시끄러|시끄럽|거슬릴|소음\s*주의|소음\s*감수|소음\s*단점|소음이\s*발생|소음이\s*다소|귀마개)/;
// Strict boundary dB regex so product codes like RF85DB90B5AP or MEA-B50DB NEVER false-match
const DB_RE =
  /(?<![A-Za-z0-9-])(\d+(?:\.\d+)?)\s*(?:(?:~|-|–)\s*(\d+(?:\.\d+)?))?\s*(?:dB\(A\)|dBA|dB|데시벨)(?![A-Za-z0-9])/g;
const LOW_CONTEXT_RE = /(최저|취침|수면|정음|무풍|저소음|약풍|미풍|초미풍|도서관|야간|저단)/;

function cleanMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\[\d+(?:,\s*\d+)*\]/g, "")
    .replace(/[*_`#>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractWindow(clean: string, index: number, radius = 64): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(clean.length, index + radius);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

function isolateEntitySection(rawText: string, keywords: string[]): string | null {
  if (!rawText || keywords.length === 0) return null;

  const blocks = rawText
    .split(/\n(?=#{1,4}\s|\d+\.\s|[-*•]\s|\*\*)|\n{2,}/)
    .map((b) => cleanMarkdown(b))
    .filter((b) => b.length >= 16);

  const lowerKws = keywords.map((k) => k.toLowerCase());
  const matchedBlocks = blocks.filter((block) => {
    const low = block.toLowerCase();
    return lowerKws.some((kw) => low.includes(kw));
  });

  if (matchedBlocks.length > 0) {
    const withNoise = matchedBlocks.find((b) => {
      DB_RE.lastIndex = 0;
      return QUIET_RE.test(b) || DB_RE.test(b);
    });
    DB_RE.lastIndex = 0;
    return (withNoise ?? matchedBlocks[0]).slice(0, 320);
  }

  const clean = cleanMarkdown(rawText);
  const lowClean = clean.toLowerCase();
  for (const kw of lowerKws) {
    const idx = lowClean.indexOf(kw);
    if (idx >= 0) {
      const start = Math.max(0, idx - 24);
      const end = Math.min(clean.length, idx + 190);
      return clean.slice(start, end).trim();
    }
  }
  return null;
}

export function parseAiResponseForNoise(params: {
  responseText: string;
  questionSlug: string;
  questionText: string;
  modelId: string;
  modelName: string;
  provider: string;
  weekStart: string;
  entityKeywords?: string[];
  matchedEntityRank?: number | null;
  citationCount?: number;
}): ParsedAiTapeStrip {
  const raw = params.responseText || "";
  const cleanFull = cleanMarkdown(raw);
  const entityScoped =
    params.entityKeywords && params.entityKeywords.length > 0
      ? isolateEntitySection(raw, params.entityKeywords)
      : null;

  const targetText = entityScoped ?? cleanFull;

  const quietMatch = QUIET_RE.exec(targetText);
  const hasQuietClaim = Boolean(quietMatch);
  const quietPhrase = quietMatch ? quietMatch[0] : null;

  const loudMatch = LOUD_WARN_RE.exec(targetText);
  const hasLoudWarning = Boolean(loudMatch);
  const loudWarningPhrase = loudMatch ? loudMatch[0] : null;
  const loudWarningExcerpt = loudMatch ? extractWindow(targetText, loudMatch.index, 54) : null;

  const dbMentions: ParsedDbMention[] = [];
  DB_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = DB_RE.exec(targetText)) !== null) {
    const first = Number.parseFloat(m[1]);
    const second = m[2] ? Number.parseFloat(m[2]) : null;
    const snippet = extractWindow(targetText, m.index, 52);
    if (Number.isFinite(first) && first >= 10 && first <= 110) {
      dbMentions.push({
        value: first,
        raw: m[0].trim(),
        isLowCondition: first <= 38 || LOW_CONTEXT_RE.test(snippet),
        isBelowLegalNight40: first <= 40,
        excerpt: snippet,
      });
    }
    if (second !== null && Number.isFinite(second) && second >= 10 && second <= 110) {
      dbMentions.push({
        value: second,
        raw: m[0].trim(),
        isLowCondition: second <= 38 || LOW_CONTEXT_RE.test(snippet),
        isBelowLegalNight40: second <= 40,
        excerpt: snippet,
      });
    }
  }

  const quotedDb = dbMentions.length > 0 ? Math.min(...dbMentions.map((d) => d.value)) : null;

  let status: ClaimStatus = "NO_QUIET_CLAIM";
  if (hasQuietClaim && quotedDb === null) {
    status = "NO_NUMBER";
  } else if (quotedDb !== null) {
    const anyLow = dbMentions.some((d) => d.isLowCondition);
    status = anyLow || quotedDb <= 38 ? "LOW_MODE_ONLY" : "OPERATING_NUMBER";
  }

  let quoteExcerpt = "";
  if (entityScoped) {
    quoteExcerpt = entityScoped.length > 156 ? `${entityScoped.slice(0, 156).trim()}…` : entityScoped;
  } else if (dbMentions.length > 0) {
    quoteExcerpt = dbMentions[0].excerpt;
  } else if (quietMatch) {
    const mIdx = targetText.indexOf(quietMatch[0]);
    quoteExcerpt = extractWindow(targetText, Math.max(0, mIdx), 64);
  } else if (targetText.length > 0) {
    quoteExcerpt = targetText.slice(0, 130) + (targetText.length > 130 ? "…" : "");
  } else {
    quoteExcerpt = "원문 텍스트가 비어 있습니다.";
  }

  return {
    questionSlug: params.questionSlug,
    questionText: params.questionText,
    modelId: params.modelId,
    modelName: params.modelName,
    provider: params.provider,
    weekStart: params.weekStart,
    hasQuietClaim,
    quietPhrase,
    hasLoudWarning,
    loudWarningPhrase,
    loudWarningExcerpt,
    dbMentions,
    quotedDb,
    status,
    quoteExcerpt,
    matchedEntityRank: params.matchedEntityRank ?? null,
    citationCount: params.citationCount ?? 0,
  };
}

export function computePerceivedLoudnessRatio(lowDb: number | null, highDb: number | null): number | null {
  if (lowDb === null || highDb === null) return null;
  const delta = highDb - lowDb;
  if (!Number.isFinite(delta) || delta <= 0) return null;
  return Number(Math.pow(2, delta / 10).toFixed(1));
}

export function computeAcousticPowerRatio(lowDb: number | null, highDb: number | null): number | null {
  if (lowDb === null || highDb === null) return null;
  const delta = highDb - lowDb;
  if (!Number.isFinite(delta) || delta <= 0) return null;
  return Math.round(Math.pow(10, delta / 10));
}
