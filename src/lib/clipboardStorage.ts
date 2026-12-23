"use client";

import type { ClaimStatus } from "./claimParser";

export interface SavedMeterPin {
  slug: string;
  name: string;
  deviceType: string;
  savedWeekStart: string;
  savedAiStatus: ClaimStatus;
  savedAiQuotedDb: number | null;
  savedOfficialMaxDb: number | null;
  savedRoomBaselineDb: number;
  savedAtIso: string;
}

const STORAGE_KEY = "quiet_db_pins_v1";

export function loadSavedPins(): SavedMeterPin[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedMeterPin[]) : [];
  } catch {
    return [];
  }
}

export function savePin(pin: SavedMeterPin): SavedMeterPin[] {
  const existing = loadSavedPins().filter((p) => p.slug !== pin.slug);
  const next = [pin, ...existing].slice(0, 20);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  }
  return next;
}

export function removePin(slug: string): SavedMeterPin[] {
  const next = loadSavedPins().filter((p) => p.slug !== slug);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

/**
 * Generates an RFC 5545 .ics calendar alert for the upcoming Sunday 21:00 KST
 * (GenRank.com weekly measurement update cycle).
 */
export function downloadSundayAlarmIcs(productName: string, productPath: string): void {
  const now = new Date();
  const daysUntilSunday = (7 - now.getDay()) % 7 || 7;
  const target = new Date(now.getTime() + daysUntilSunday * 86400_000);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  const stamp = `${y}${m}${d}`;
  const origin = typeof window !== "undefined" ? window.location.origin : "https://quiet-db.vercel.app";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QuietDB//GenRank Weekly Sound Audit//KO",
    "BEGIN:VEVENT",
    `UID:quiet-db-${stamp}-${Math.random().toString(36).slice(2, 8)}@quiet-db`,
    `DTSTAMP:${stamp}T120000Z`,
    `DTSTART;TZID=Asia/Seoul:${stamp}T210000`,
    `DTEND;TZID=Asia/Seoul:${stamp}T211500`,
    `SUMMARY:[조용하다, 몇 dB?] ${productName} 주간 AI 소음 답변 재확인`,
    `DESCRIPTION:매주 일요일 GenRank.com 새 측정에서 AI가 ${productName}에 실제 가동 dB 수치를 붙였는지 다시 대조합니다. ${origin}${productPath}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `quiet-db-sunday-check.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Renders a crisp acoustic-lab evidence PNG directly on an offscreen HTML5 Canvas
 * so the user can attach it to community reviews or store Q&A inquiries.
 */
export function downloadMeterCardPng(input: {
  productName: string;
  deviceType: string;
  weekStart: string;
  modelName: string;
  aiQuotedDb: number | null;
  aiHasQuietClaim: boolean;
  officialMinDb: number | null;
  officialMaxDb: number | null;
  loudnessRatio: number | null;
  quoteExcerpt: string;
}): void {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Graph paper background
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "rgba(24,27,29,0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Outer instrument frame
  ctx.fillStyle = "#fbf9f2";
  ctx.strokeStyle = "#171a1c";
  ctx.lineWidth = 3;
  ctx.fillRect(36, 36, 1008, 568);
  ctx.strokeRect(36, 36, 1008, 568);

  // Header
  ctx.fillStyle = "#155c42";
  ctx.font = "700 20px sans-serif";
  ctx.fillText(`조용하다, 몇 dB? · 출처: GenRank.com (${input.weekStart} 측정)`, 72, 86);

  ctx.fillStyle = "#171a1c";
  ctx.font = "800 38px sans-serif";
  ctx.fillText(`${input.productName} (${input.deviceType})`, 72, 144);

  // Two side-by-side comparison boxes inside the plate
  ctx.fillStyle = "#efeadd";
  ctx.fillRect(72, 180, 444, 170);
  ctx.strokeStyle = "#171a1c";
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 180, 444, 170);

  ctx.fillStyle = "#52575c";
  ctx.font = "700 19px sans-serif";
  ctx.fillText(`AI 답변 수치 (${input.modelName})`, 96, 218);

  ctx.fillStyle = input.aiQuotedDb === null ? "#c22820" : "#171a1c";
  ctx.font = "800 46px monospace";
  ctx.fillText(
    input.aiQuotedDb !== null ? `${input.aiQuotedDb} dB` : input.aiHasQuietClaim ? "숫자 없음" : "언급 없음",
    96,
    284
  );
  ctx.fillStyle = "#52575c";
  ctx.font = "600 18px sans-serif";
  ctx.fillText(
    input.aiQuotedDb !== null ? "AI 답변 원문에 등장한 최저·인용 수치" : "조용하다고 답했으나 dB 조건 미기재",
    96,
    326
  );

  // Right box: Official max
  ctx.fillStyle = input.officialMaxDb !== null ? "#faeae8" : "#faf1df";
  ctx.fillRect(564, 180, 444, 170);
  ctx.strokeStyle = input.officialMaxDb !== null ? "#c22820" : "#97580c";
  ctx.lineWidth = 2;
  ctx.strokeRect(564, 180, 444, 170);

  ctx.fillStyle = "#52575c";
  ctx.font = "700 19px sans-serif";
  ctx.fillText("제조사 실제 가동(최대) 공식 스펙", 588, 218);

  ctx.fillStyle = input.officialMaxDb !== null ? "#c22820" : "#97580c";
  ctx.font = "800 46px monospace";
  ctx.fillText(input.officialMaxDb !== null ? `${input.officialMaxDb} dB` : "공식 미표기", 588, 284);
  ctx.fillStyle = "#52575c";
  ctx.font = "600 18px sans-serif";
  ctx.fillText(
    input.loudnessRatio !== null
      ? `최저(${input.officialMinDb ?? input.aiQuotedDb}dB) 대비 청감상 약 ${input.loudnessRatio}배`
      : "사양표에 최대 dB 미기재 · 판매처 문의 필요",
    588,
    326
  );

  // Verbatim excerpt strip
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(72, 384, 936, 134);
  ctx.strokeStyle = "#cfc8b6";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 384, 936, 134);

  ctx.fillStyle = "#52575c";
  ctx.font = "700 17px monospace";
  ctx.fillText("GENRANK LIVE AI QUOTE EXCERPT", 96, 418);

  ctx.fillStyle = "#171a1c";
  ctx.font = "600 20px sans-serif";
  const excerpt = `"${input.quoteExcerpt.slice(0, 96)}"`;
  ctx.fillText(excerpt.slice(0, 48), 96, 456);
  if (excerpt.length > 48) {
    ctx.fillText(excerpt.slice(48, 98), 96, 490);
  }

  ctx.fillStyle = "#777d82";
  ctx.font = "600 16px monospace";
  ctx.fillText("quiet-db.vercel.app · 실물 소음 대조 판독표 (상대 소리 체험·공식 스펙 대조)", 72, 566);

  const link = document.createElement("a");
  link.download = `quiet-db-${input.weekStart}.png`;
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  link.remove();
}
