"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AcousticPreviewEngine } from "@/lib/audioEngine";
import { buildSellerInquiryMessage, ROOM_BASELINES } from "@/lib/appliances";
import { computePerceivedLoudnessRatio, type ParsedAiTapeStrip } from "@/lib/claimParser";
import {
  downloadMeterCardPng,
  downloadSundayAlarmIcs,
  loadSavedPins,
  savePin,
} from "@/lib/clipboardStorage";
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank-urls";
import type { AuditedApplianceItem } from "@/lib/service";
import { AnalogDialSvg } from "./AnalogDialSvg";

type FilterKind = "ALL" | "GAP_VERIFIED" | "UNPUBLISHED" | "LOW_GAP_HONEST";

function statusLabel(status: ParsedAiTapeStrip["status"]): { text: string; cls: string } {
  if (status === "NO_NUMBER") return { text: "숫자 없음 · 조건 미기재", cls: "stamp-badge stamp-danger" };
  if (status === "LOW_MODE_ONLY") return { text: "최저·취침 수치만 인용", cls: "stamp-badge stamp-warn" };
  if (status === "OPERATING_NUMBER") return { text: "가동 소음 수치 포함", cls: "stamp-badge stamp-ok" };
  return { text: "조용·저소음 언급 없음", cls: "stamp-badge" };
}

function specBadge(item: AuditedApplianceItem): { text: string; cls: string } {
  const st = item.spec.specStatus;
  if (st === "GAP_VERIFIED") {
    return {
      text: item.perceivedLoudnessRatio ? `청감 약 ${item.perceivedLoudnessRatio}배 격차 확인` : "최소↔최대 격차 확인",
      cls: "stamp-badge stamp-danger",
    };
  }
  if (st === "LOW_GAP_HONEST") {
    return { text: "표준 34dB 공식 인증 · 정직 대조군", cls: "stamp-badge stamp-ok" };
  }
  if (st === "MAX_UNPUBLISHED") {
    return { text: "제조사 최대 dB 미표기 · 판정 불가", cls: "stamp-badge stamp-warn" };
  }
  return { text: "제조사 최저·최대 dB 모두 미표기", cls: "stamp-badge stamp-warn" };
}

export function SplMeterStudio({
  appliances,
  weekStart,
  initialSlug,
  compact = false,
}: {
  appliances: AuditedApplianceItem[];
  weekStart: string;
  initialSlug?: string;
  compact?: boolean;
}) {
  const [filter, setFilter] = useState<FilterKind>("ALL");
  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialSlug || appliances[1]?.spec.slug || appliances[0]?.spec.slug || ""
  );
  const [tapeIdx, setTapeIdx] = useState<number>(0);
  const [activeMode, setActiveMode] = useState<"ai" | "operating">("operating");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [roomPresetId, setRoomPresetId] = useState<string>("studio-evening");
  const [roomEstimatedDb, setRoomEstimatedDb] = useState<number>(38);
  const [micMeasuring, setMicMeasuring] = useState<boolean>(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [copiedBtn, setCopiedBtn] = useState<boolean>(false);
  const [pinnedSlugs, setPinnedSlugs] = useState<string[]>([]);

  const engineRef = useRef<AcousticPreviewEngine | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setPinnedSlugs(loadSavedPins().map((p) => p.slug));
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const filteredAppliances = useMemo(() => {
    if (filter === "ALL") return appliances;
    if (filter === "GAP_VERIFIED") return appliances.filter((a) => a.spec.specStatus === "GAP_VERIFIED");
    if (filter === "LOW_GAP_HONEST") return appliances.filter((a) => a.spec.specStatus === "LOW_GAP_HONEST");
    return appliances.filter(
      (a) => a.spec.specStatus === "MAX_UNPUBLISHED" || a.spec.specStatus === "BOTH_UNPUBLISHED"
    );
  }, [appliances, filter]);

  const current = useMemo(() => {
    return (
      appliances.find((a) => a.spec.slug === selectedSlug) ||
      filteredAppliances[0] ||
      appliances[0]
    );
  }, [appliances, filteredAppliances, selectedSlug]);

  const tapes = current?.tapes ?? [];
  const activeTape = tapes[tapeIdx] ?? current?.primaryTape ?? null;

  // Derive sound audition dBs transparently
  const quietAuditionDb = activeTape?.quotedDb ?? current?.spec.minDb ?? 25;
  const loudAuditionDb = current?.spec.maxDb ?? current?.spec.demoFallbackMaxDb ?? 52;
  const activeSoundDb = activeMode === "ai" ? quietAuditionDb : loudAuditionDb;
  const isLoudSimulated = current?.spec.maxDb === null;

  const activeLoudnessRatio = useMemo(() => {
    if (!current) return null;
    const baseLow = activeTape?.quotedDb ?? current.spec.minDb;
    return computePerceivedLoudnessRatio(baseLow, current.spec.maxDb);
  }, [activeTape, current]);

  // Keep Web Audio smoothly synced when mode or appliance changes while playing
  useEffect(() => {
    if (!isPlaying || !current) return;
    if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
    engineRef.current.updateLevel(current.spec.soundProfile, activeSoundDb, Math.max(quietAuditionDb, loudAuditionDb));
  }, [isPlaying, current, activeSoundDb, quietAuditionDb, loudAuditionDb]);

  // Oscilloscope live animation loop
  useEffect(() => {
    const canvas = scopeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const buf = new Uint8Array(new ArrayBuffer(256));

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#171b1c";
      ctx.fillRect(0, 0, w, h);

      // Subtle center reference hairline
      ctx.strokeStyle = "rgba(169,189,179,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const hasWave = isPlaying && engineRef.current?.getWaveform(buf);
      ctx.strokeStyle = activeMode === "operating" ? "#f26b63" : "#7ee0b4";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (hasWave) {
        const slice = w / buf.length;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          const y = h / 2 + v * (h * 0.44);
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
      } else {
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
      }
      ctx.stroke();

      if (isPlaying) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, activeMode]);

  if (!current) return null;

  const handleSelectAppliance = (slug: string) => {
    setSelectedSlug(slug);
    setTapeIdx(0);
    setCopyFeedback(null);
  };

  const handleToggleSound = () => {
    if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
    if (isPlaying) {
      engineRef.current.stopSound();
      setIsPlaying(false);
    } else {
      engineRef.current.start(current.spec.soundProfile, activeSoundDb, Math.max(quietAuditionDb, loudAuditionDb));
      setIsPlaying(true);
    }
  };

  const handleModeSwitch = (mode: "ai" | "operating") => {
    setActiveMode(mode);
    if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
    const nextDb = mode === "ai" ? quietAuditionDb : loudAuditionDb;
    if (isPlaying) {
      engineRef.current.updateLevel(current.spec.soundProfile, nextDb, Math.max(quietAuditionDb, loudAuditionDb));
    }
  };

  const handleMeasureMic = async () => {
    setMicMeasuring(true);
    setMicMessage("3초간 내 방 상대 레벨을 재는 중입니다 (브라우저 로컬 처리 · 녹음·서버 전송 없음)...");
    try {
      if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
      // Pause playback during mic sampling so speaker doesn't feed into mic
      const wasPlaying = isPlaying;
      if (wasPlaying) {
        engineRef.current.stopSound();
        setIsPlaying(false);
      }
      const res = await engineRef.current.sampleRoomRelativeLevel(2400);
      setRoomPresetId("mic-live");
      setRoomEstimatedDb(res.estimatedRoomDb);
      setMicMessage(
        `내 방 상대 추정치 ${res.estimatedRoomDb} (입력 ${res.dbfs} dBFS · ${res.settingsApplied} · 교정 SPL 아님)`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "마이크 접근이 거부되었습니다.";
      setMicMessage(`${msg} — 아래 방 기준 프리셋으로 바로 비교할 수 있습니다.`);
    } finally {
      setMicMeasuring(false);
    }
  };

  const handleCopyInquiry = async () => {
    const msg = buildSellerInquiryMessage(current.spec, activeTape?.quotedDb ?? current.spec.minDb);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedBtn(true);
      setCopyFeedback("판매처·고객센터용 최대 dB 문의 문구를 복사했습니다.");
      window.setTimeout(() => setCopiedBtn(false), 3000);
    } catch {
      setCopiedBtn(false);
      setCopyFeedback("클립보드 자동 복사가 막혀 있어 아래 제품 정밀 판독표에서 문구를 확인해 주세요.");
    }
  };

  const handlePinAppliance = () => {
    const next = savePin({
      slug: current.spec.slug,
      name: current.spec.name,
      deviceType: current.spec.deviceType,
      savedWeekStart: weekStart,
      savedAiStatus: activeTape?.status ?? "NO_QUIET_CLAIM",
      savedAiQuotedDb: activeTape?.quotedDb ?? null,
      savedOfficialMaxDb: current.spec.maxDb,
      savedRoomBaselineDb: roomEstimatedDb,
      savedAtIso: new Date().toISOString(),
    });
    setPinnedSlugs(next.map((p) => p.slug));
    setCopyFeedback(`"${current.spec.shortName}"을 내 측정 기록지에 꽂았습니다. 다음 일요일 새 측정과 자동 대조됩니다.`);
  };

  const isPinned = pinnedSlugs.includes(current.spec.slug);
  const badge = specBadge(current);
  const tapeSt = activeTape ? statusLabel(activeTape.status) : null;

  const roomDeltaMax =
    current.spec.maxDb !== null ? Number((current.spec.maxDb - roomEstimatedDb).toFixed(1)) : null;

  return (
    <div>
      {/* Specimen Filter + Selector Strip (hidden on single-product detail page) */}
      {!compact && (
        <div className="specimen-bar" aria-label="가전 시료 선택">
          <div className="filter-row" role="group" aria-label="검증 상태별 필터">
            <button
              type="button"
              className="filter-pill"
              aria-pressed={filter === "ALL"}
              onClick={() => setFilter("ALL")}
            >
              전체 {appliances.length}종
            </button>
            <button
              type="button"
              className="filter-pill"
              aria-pressed={filter === "GAP_VERIFIED"}
              onClick={() => {
                setFilter("GAP_VERIFIED");
                const first = appliances.find((a) => a.spec.specStatus === "GAP_VERIFIED");
                if (first) handleSelectAppliance(first.spec.slug);
              }}
            >
              격차 확인 {appliances.filter((a) => a.spec.specStatus === "GAP_VERIFIED").length}
            </button>
            <button
              type="button"
              className="filter-pill"
              aria-pressed={filter === "UNPUBLISHED"}
              onClick={() => {
                setFilter("UNPUBLISHED");
                const first = appliances.find(
                  (a) => a.spec.specStatus === "MAX_UNPUBLISHED" || a.spec.specStatus === "BOTH_UNPUBLISHED"
                );
                if (first) handleSelectAppliance(first.spec.slug);
              }}
            >
              제조사 최대 dB 미표기{" "}
              {
                appliances.filter(
                  (a) => a.spec.specStatus === "MAX_UNPUBLISHED" || a.spec.specStatus === "BOTH_UNPUBLISHED"
                ).length
              }
            </button>
            <button
              type="button"
              className="filter-pill"
              aria-pressed={filter === "LOW_GAP_HONEST"}
              onClick={() => {
                setFilter("LOW_GAP_HONEST");
                const first = appliances.find((a) => a.spec.specStatus === "LOW_GAP_HONEST");
                if (first) handleSelectAppliance(first.spec.slug);
              }}
            >
              정직 대조군 {appliances.filter((a) => a.spec.specStatus === "LOW_GAP_HONEST").length}
            </button>
          </div>

          <div className="specimen-strip" role="tablist" aria-label="가전 제품 선택 탭">
            {filteredAppliances.map((item) => {
              const sel = item.spec.slug === current.spec.slug;
              const quickMetric =
                item.spec.maxDb !== null
                  ? `${item.spec.minDb ?? "?"}→${item.spec.maxDb}dB`
                  : item.spec.minDb !== null
                    ? `${item.spec.minDb}dB / 최대 미표기`
                    : "공식 dB 미표기";
              return (
                <button
                  key={item.spec.slug}
                  type="button"
                  role="tab"
                  aria-selected={sel}
                  className="specimen-tab"
                  onClick={() => handleSelectAppliance(item.spec.slug)}
                >
                  <span className="specimen-tab-name">{item.spec.shortName}</span>
                  <span className="specimen-tab-meta">
                    {item.spec.deviceType} · {quickMetric}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* THE SINGLE PHYSICAL ARTIFACT: ANALOG ACOUSTIC SPL METER */}
      <section className="meter-chassis" aria-label={`${current.spec.name} 아날로그 소음 대조 계측기`}>
        <span className="meter-screw meter-screw-tl" aria-hidden="true" />
        <span className="meter-screw meter-screw-tr" aria-hidden="true" />
        <span className="meter-screw meter-screw-bl" aria-hidden="true" />
        <span className="meter-screw meter-screw-br" aria-hidden="true" />

        {/* Instrument Nameplate */}
        <div className="meter-nameplate">
          <div>
            <h2 className="meter-model-title">{current.spec.name}</h2>
            <div className="meter-model-sub">
              <span>{current.spec.deviceType}</span>
              {current.categoryRank !== null && (
                <span className="mono">
                  GenRank 부문 {current.categoryRank}위
                  {current.categoryTotal ? ` / ${current.categoryTotal}개` : ""}
                </span>
              )}
              <span className="mono">
                이번 주 조용 언급 {current.quietClaimCount}/{current.tapes.length}편
              </span>
            </div>
          </div>
          <span className={badge.cls}>{badge.text}</span>
        </div>

        {/* Analog Dial Well + 3-Channel Instrument Readout + Live Oscilloscope */}
        <div className="dial-well">
          <AnalogDialSvg
            aiDb={activeTape?.quotedDb ?? null}
            aiHasQuietClaim={activeTape?.hasQuietClaim ?? false}
            officialMaxDb={current.spec.maxDb}
            officialMinDb={current.spec.minDb}
            roomBaselineDb={roomEstimatedDb}
            activeMode={activeMode}
            isPlaying={isPlaying}
            activeSoundDb={activeSoundDb}
            productShortName={current.spec.shortName}
          />

          <div className="readout-strip">
            <div className="readout-cell">
              <div className="readout-label">
                <span className="dot-swatch dot-ink" aria-hidden="true" />
                AI 답변 수치
              </div>
              <div
                className={`readout-val ${
                  activeTape?.status === "NO_NUMBER" ? "readout-val-danger" : ""
                }`}
              >
                {activeTape?.quotedDb !== null && activeTape?.quotedDb !== undefined
                  ? `${activeTape.quotedDb} dB`
                  : activeTape?.hasQuietClaim
                    ? "숫자 없음"
                    : "언급 없음"}
              </div>
              <div className="readout-caption">
                {activeTape?.status === "NO_NUMBER"
                  ? `"${activeTape.quietPhrase ?? "조용하다"}" 표현만 있고 dB 누락`
                  : activeTape?.quotedDb !== null && activeTape?.quotedDb !== undefined
                    ? `${activeTape.modelName} 원문 인용 수치`
                    : `${activeTape?.modelName ?? "AI"} 답변에서 소음 수치 미언급`}
              </div>
            </div>

            <div className="readout-cell">
              <div className="readout-label">
                <span
                  className={`dot-swatch ${current.spec.maxDb !== null ? "dot-vermilion" : "dot-amber"}`}
                  aria-hidden="true"
                />
                제조사 실제 가동
              </div>
              <div
                className={`readout-val ${
                  current.spec.specStatus === "LOW_GAP_HONEST"
                    ? "readout-val-ok"
                    : current.spec.maxDb !== null
                      ? "readout-val-danger"
                      : "readout-val-warn"
                }`}
              >
                {current.spec.maxDb !== null ? `${current.spec.maxDb} dB` : "공식 미표기"}
              </div>
              <div className="readout-caption">
                {current.spec.maxModeLabel}
                {activeLoudnessRatio !== null ? ` · 청감 약 ${activeLoudnessRatio}배` : ""}
              </div>
            </div>

            <div className="readout-cell">
              <div className="readout-label">
                <span className="dot-swatch dot-pine" aria-hidden="true" />
                내 방 기준 대조
              </div>
              <div className="readout-val readout-val-ok">
                {roomDeltaMax !== null
                  ? roomDeltaMax > 0
                    ? `+${roomDeltaMax} dB`
                    : `${roomDeltaMax} dB`
                  : `기준 ${roomEstimatedDb}`}
              </div>
              <div className="readout-caption">
                {roomDeltaMax !== null
                  ? roomDeltaMax >= 10
                    ? `추정 방 소음(${roomEstimatedDb})보다 뚜렷하게 큼`
                    : `추정 방 소음(${roomEstimatedDb})과 비슷한 대역`
                  : `최대 dB 미표기 · 판매처 확인 필요`}
              </div>
            </div>
          </div>

          <div className="scope-strip" aria-hidden="true">
            <span className="scope-label">
              {isPlaying
                ? `LIVE ${activeMode === "ai" ? "LOW" : "MAX"} · ${activeSoundDb}dB REL`
                : "AUDIO IDLE · STANDBY"}
            </span>
            <canvas ref={scopeCanvasRef} width={360} height={30} className="scope-canvas" />
          </div>
        </div>

        {/* Physical Control Deck */}
        <div className="control-deck">
          <div>
            <div className="mode-switch-label">
              1. 작동 조건 스위치 — AI가 말한 조건과 실제 가동 조건을 맞대어 바늘과 소리 차이를 확인하세요
            </div>
            <div className="mode-rocker" role="group" aria-label="작동 조건 전환 스위치">
              <button
                type="button"
                className="mode-rocker-btn"
                aria-pressed={activeMode === "ai"}
                onClick={() => handleModeSwitch("ai")}
              >
                <span className="mode-rocker-title">AI가 말한 조건 (취침·최소)</span>
                <span className="mode-rocker-sub">
                  {activeTape?.quotedDb !== null && activeTape?.quotedDb !== undefined
                    ? `AI 인용 ${activeTape.quotedDb} dB`
                    : current.spec.minDb !== null
                      ? `공식 최저 ${current.spec.minDb} dB (${current.spec.minModeLabel})`
                      : `수치 미기재 · 취침 기준 ${quietAuditionDb} dB 가정`}
                </span>
              </button>
              <button
                type="button"
                className="mode-rocker-btn mode-loud"
                aria-pressed={activeMode === "operating"}
                onClick={() => handleModeSwitch("operating")}
              >
                <span className="mode-rocker-title">실제 가동 조건 (표준·최대)</span>
                <span className="mode-rocker-sub">
                  {current.spec.maxDb !== null
                    ? `공식 ${current.spec.maxDb} dB (${current.spec.maxModeLabel})`
                    : `공식 미표기 · 참고 시뮬 ${loudAuditionDb} dB`}
                </span>
              </button>
            </div>
          </div>

          <div className="audio-action-row">
            <button
              type="button"
              className={`btn-primary ${isPlaying ? "btn-playing" : ""}`}
              onClick={handleToggleSound}
            >
              {isPlaying
                ? `소리 끄기 (현재 ${activeMode === "ai" ? "취침·최소" : "실제 가동"} 재생 중)`
                : `소리 켜기 — ${activeMode === "ai" ? "취침" : "실제 가동"} 상대 차이 직접 듣기`}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={micMeasuring}
              onClick={handleMeasureMic}
            >
              {micMeasuring ? "3초 측정 중..." : "내 방 상대 레벨 3초 재기 (마이크)"}
            </button>
          </div>

          <p className="honesty-note">
            <strong>청음 안내:</strong> 두 모드의 <strong>상대 크기 차이</strong>를 흉내 낸 합성 소리입니다(실제
            제품의 절대 음압·음색과 다름 · 스마트폰 스피커는 저주파 재현 제한).
            {isLoudSimulated &&
              ` 이 모델은 제조사 최대 dB가 공식 미표기 상태이므로 실제 가동 청음은 동급 참고치(${loudAuditionDb} dB) 기준 시뮬레이션으로 표시합니다.`}
          </p>

          <div className="room-bar" role="group" aria-label="내 방 배경음 추정 기준">
            <span className="room-bar-title">방 기준 추정치:</span>
            {ROOM_BASELINES.map((b) => (
              <button
                key={b.id}
                type="button"
                className="room-chip"
                aria-pressed={roomPresetId === b.id}
                onClick={() => {
                  setRoomPresetId(b.id);
                  setRoomEstimatedDb(b.estimatedDb);
                  setMicMessage(null);
                }}
              >
                {b.label} ({b.estimatedDb})
              </button>
            ))}
            {micMessage && <div className="mic-status-msg">{micMessage}</div>}
          </div>
        </div>

        {/* Extruded GenRank Live Measurement Thermal Tape Strip */}
        <div className="tape-slot" aria-hidden="true" />
        <div className="tape-paper" aria-label="GenRank 실시간 AI 답변 측정 테이프">
          <div className="tape-head">
            <span className="tape-code">
              GENRANK LIVE TAPE · 기준 {weekStart}
              {activeTape?.weekStart && activeTape.weekStart !== weekStart
                ? ` (질문 측정 ${activeTape.weekStart})`
                : ""}
            </span>
            {tapeSt && <span className={tapeSt.cls}>{tapeSt.text}</span>}
          </div>

          {tapes.length > 1 && (
            <div className="model-tabs" role="tablist" aria-label="AI 모델별 원문 답변 선택">
              {tapes.map((t, idx) => (
                <button
                  key={`${t.questionSlug}-${t.modelId}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === tapeIdx}
                  className="model-tab"
                  onClick={() => setTapeIdx(idx)}
                >
                  {t.modelName} ({t.quotedDb !== null ? `${t.quotedDb}dB` : t.hasQuietClaim ? "숫자없음" : "일반"})
                </button>
              ))}
            </div>
          )}

          {activeTape && (
            <>
              <div className="readout-caption" style={{ marginBottom: 6 }}>
                질문:{" "}
                <Link href={`/q/${activeTape.questionSlug}`} style={{ fontWeight: 700 }}>
                  “{activeTape.questionText}”
                </Link>
              </div>
              <blockquote className="tape-quote">“{activeTape.quoteExcerpt}”</blockquote>
            </>
          )}

          <p className="tape-verdict">
            <strong>공식 스펙 대조 ({current.spec.specSourceName}):</strong> {current.spec.specNote}{" "}
            <span style={{ color: "var(--ink-muted)" }}>실사용 장면: {current.spec.typicalUsageContext}.</span>
          </p>

          {/* Direct Clickable GenRank & Manufacturer Source Links */}
          <div className="tape-links">
            {activeTape && (
              <a
                href={genrankQuestionUrl(activeTape.questionSlug)}
                target="_blank"
                rel="noopener noreferrer"
              >
                GenRank 질문 원문 ↗
              </a>
            )}
            <a
              href={genrankEntityUrl(current.spec.entitySlug)}
              target="_blank"
              rel="noopener noreferrer"
            >
              GenRank 제품 페이지 ↗
            </a>
            <a
              href={genrankCategoryUrl(current.spec.categoryKey)}
              target="_blank"
              rel="noopener noreferrer"
            >
              GenRank 카테고리 순위 ↗
            </a>
            <a href={current.spec.specSourceUrl} target="_blank" rel="noopener noreferrer">
              제조사 공식 출처 ↗
            </a>
            {!compact && (
              <Link href={`/p/${current.spec.slug}`}>제품 정밀 판독표 →</Link>
            )}
          </div>

          {/* Immediate Consumer Actions */}
          <div className="action-strip">
            <button type="button" className="btn-secondary" aria-pressed={copiedBtn} onClick={handleCopyInquiry}>
              {copiedBtn ? "문의 문구 복사됨" : "판매처에 최대 dB 묻기 문구 복사"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              aria-pressed={isPinned}
              onClick={handlePinAppliance}
            >
              {isPinned ? "내 기록지에 꽂힘 (갱신)" : "내 측정 기록지에 꽂기"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => downloadSundayAlarmIcs(current.spec.name, `/p/${current.spec.slug}`)}
            >
              일요일 21시 재확인 (.ics)
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() =>
                downloadMeterCardPng({
                  productName: current.spec.name,
                  deviceType: current.spec.deviceType,
                  weekStart: activeTape?.weekStart || weekStart,
                  modelName: activeTape?.modelName || "AI",
                  aiQuotedDb: activeTape?.quotedDb ?? null,
                  aiHasQuietClaim: activeTape?.hasQuietClaim ?? false,
                  officialMinDb: current.spec.minDb,
                  officialMaxDb: current.spec.maxDb,
                  loudnessRatio: activeLoudnessRatio,
                  quoteExcerpt: activeTape?.quoteExcerpt || current.spec.specNote,
                })
              }
            >
              판독표 PNG 저장
            </button>
            {copyFeedback && <div className="copy-feedback" role="status">{copyFeedback}</div>}
          </div>
        </div>
      </section>
    </div>
  );
}
