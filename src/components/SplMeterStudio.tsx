"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AcousticPreviewEngine, type MaskingTrack } from "@/lib/audioEngine";
import { buildSellerInquiryMessage, ROOM_BASELINES, STATUTORY_NOISE_REFS } from "@/lib/appliances";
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
      text: item.perceivedLoudnessRatio
        ? `40dB 참고선 초과 · 청감 약 ${item.perceivedLoudnessRatio}배`
        : "최소↔최대 격차 확인",
      cls: "stamp-badge stamp-danger",
    };
  }
  if (st === "LOW_GAP_HONEST") {
    return { text: "40dB 참고선 이하 · 표준 34dB 인증", cls: "stamp-badge stamp-ok" };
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
    initialSlug || appliances[0]?.spec.slug || ""
  );
  const [tapeIdx, setTapeIdx] = useState<number>(0);
  const [activeMode, setActiveMode] = useState<"ai" | "operating">("operating");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [maskingTrack, setMaskingTrack] = useState<MaskingTrack>("off");
  const [recordingVoice, setRecordingVoice] = useState<boolean>(false);
  const [voiceReady, setVoiceReady] = useState<boolean>(false);
  const [roomPresetId, setRoomPresetId] = useState<string>("bedroom-night");
  const [roomEstimatedDb, setRoomEstimatedDb] = useState<number>(32);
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

  const quietAuditionDb = activeTape?.quotedDb ?? current?.spec.minDb ?? 25;
  const loudAuditionDb = current?.spec.maxDb ?? current?.spec.demoFallbackMaxDb ?? 52;
  const activeSoundDb = activeMode === "ai" ? quietAuditionDb : loudAuditionDb;
  const isLoudSimulated = current?.spec.maxDb === null;

  const activeLoudnessRatio = useMemo(() => {
    if (!current) return null;
    const baseLow = activeTape?.quotedDb ?? current.spec.minDb;
    return computePerceivedLoudnessRatio(baseLow, current.spec.maxDb);
  }, [activeTape, current]);

  useEffect(() => {
    if (!isPlaying || !current) return;
    if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
    engineRef.current.updateLevel(current.spec.soundProfile, activeSoundDb, Math.max(quietAuditionDb, loudAuditionDb));
  }, [isPlaying, current, activeSoundDb, quietAuditionDb, loudAuditionDb]);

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

      if (isPlaying) rafId = window.requestAnimationFrame(draw);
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
      engineRef.current.start(
        current.spec.soundProfile,
        activeSoundDb,
        Math.max(quietAuditionDb, loudAuditionDb),
        maskingTrack
      );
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

  const handleToggleLullaby = () => {
    const next: MaskingTrack = maskingTrack === "lullaby" ? "off" : "lullaby";
    setMaskingTrack(next);
    if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
    if (!isPlaying && next === "lullaby") {
      engineRef.current.start(
        current.spec.soundProfile,
        activeSoundDb,
        Math.max(quietAuditionDb, loudAuditionDb),
        "lullaby"
      );
      setIsPlaying(true);
    } else {
      engineRef.current.setMaskingTrack(next);
    }
  };

  const handleRecordOwnVoice = async () => {
    if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
    if (voiceReady && maskingTrack === "voice") {
      setMaskingTrack("off");
      engineRef.current.setMaskingTrack("off");
      return;
    }
    if (voiceReady && engineRef.current.hasRecordedVoice()) {
      setMaskingTrack("voice");
      if (!isPlaying) {
        engineRef.current.start(
          current.spec.soundProfile,
          activeSoundDb,
          Math.max(quietAuditionDb, loudAuditionDb),
          "voice"
        );
        setIsPlaying(true);
      } else {
        engineRef.current.setMaskingTrack("voice");
      }
      return;
    }

    setRecordingVoice(true);
    setMicMessage("2.5초간 작은 목소리로 말해 보세요 (예: '이거 켜고 잘 수 있을까?' · 브라우저 RAM 전용, 0바이트 전송)...");
    try {
      await engineRef.current.recordLocalVoiceSample(2500);
      setVoiceReady(true);
      setMaskingTrack("voice");
      engineRef.current.start(
        current.spec.soundProfile,
        activeSoundDb,
        Math.max(quietAuditionDb, loudAuditionDb),
        "voice"
      );
      setIsPlaying(true);
      setMicMessage(
        "내 목소리 위에 가전 소리를 얹었습니다. 취침 ↔ 실제 가동 스위치를 번갈아 눌러 목소리가 묻히는지 들어 보세요 (서버 전송 없음)."
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "마이크 접근이 거부되었습니다.";
      setMicMessage(`${msg} — 옆의 '밤 11시 자장가 얹기' 버튼으로 마이크 없이도 마스킹을 바로 체험할 수 있습니다.`);
    } finally {
      setRecordingVoice(false);
    }
  };

  const handleMeasureMic = async () => {
    setMicMeasuring(true);
    setMicMessage("2.5초간 밤 11시 내 방 상대 레벨을 재는 중입니다 (기기 밖 전송 없음 · 비교정 추정치)...");
    try {
      if (!engineRef.current) engineRef.current = new AcousticPreviewEngine();
      if (isPlaying) {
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
      setMicMessage(`${msg} — 아래 방 기준 버튼으로 바로 비교할 수 있습니다.`);
    } finally {
      setMicMeasuring(false);
    }
  };

  const handleCopyInquiry = async () => {
    const msg = buildSellerInquiryMessage(current.spec, activeTape?.quotedDb ?? current.spec.minDb);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedBtn(true);
      setCopyFeedback("판매처·고객센터용 실제 가동 dB 문의 문구를 복사했습니다.");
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
    setCopyFeedback(`"${current.spec.shortName}"을 내 측정 기록지에 꽂았습니다. 다음 일요일 새 측정과 자동 비교됩니다.`);
  };

  const isPinned = pinnedSlugs.includes(current.spec.slug);
  const badge = specBadge(current);
  const tapeSt = activeTape ? statusLabel(activeTape.status) : null;
  const legalDelta =
    current.spec.maxDb !== null
      ? Number((current.spec.maxDb - STATUTORY_NOISE_REFS.nightAirborneDb).toFixed(1))
      : null;

  return (
    <div>
      {/* Compact 1-row Specimen Bar ABOVE the meter (filters tucked below so 375px sees Play button with 0 scroll!) */}
      {!compact && (
        <div className="specimen-bar" aria-label="결제 후보 가전 시료 선택">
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
                  <span className="specimen-tab-meta">{quickMetric}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* THE SINGLE PHYSICAL ARTIFACT: ANALOG ACOUSTIC SPL METER */}
      <section className="meter-chassis" aria-label={`${current.spec.name} 밤 11시 침대 옆 소음 계측기`}>
        <span className="meter-screw meter-screw-tl" aria-hidden="true" />
        <span className="meter-screw meter-screw-tr" aria-hidden="true" />
        <span className="meter-screw meter-screw-bl" aria-hidden="true" />
        <span className="meter-screw meter-screw-br" aria-hidden="true" />

        {/* Compact Instrument Nameplate */}
        <div className="meter-nameplate">
          <div style={{ minWidth: 0 }}>
            <h2 className="meter-model-title">{current.spec.name}</h2>
            <div className="meter-model-sub">
              <span>{current.spec.deviceType}</span>
              {current.categoryRank !== null && (
                <a
                  href={genrankEntityUrl(current.spec.entitySlug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mono"
                  style={{ color: "var(--pine)", fontWeight: 700 }}
                >
                  GenRank {current.categoryRank}위 ↗
                </a>
              )}
              {legalDelta !== null ? (
                <span className="mono" style={{ color: legalDelta > 0 ? "var(--vermilion)" : "var(--pine)", fontWeight: 700 }}>
                  야간 40dB 대비 {legalDelta > 0 ? `+${legalDelta}dB` : `${legalDelta}dB`}
                </span>
              ) : (
                <span className="mono" style={{ color: "var(--amber)", fontWeight: 700 }}>
                  최대 dB 공식 미표기
                </span>
              )}
            </div>
          </div>
          <span className={badge.cls}>{badge.text}</span>
        </div>

        {/* Analog Dial Well */}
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

          {/* Compact Primary Action Deck IMMEDIATELY under Dial — visible above the fold on 375x812! */}
          <div className="instant-deck">
            <div className="mode-rocker" role="group" aria-label="밤 11시 작동 조건 전환 스위치">
              <button
                type="button"
                className="mode-rocker-btn"
                aria-pressed={activeMode === "ai"}
                onClick={() => handleModeSwitch("ai")}
              >
                <span className="mode-rocker-title">AI 말한 조건 (취침)</span>
                <span className="mode-rocker-sub">
                  {activeTape?.quotedDb !== null && activeTape?.quotedDb !== undefined
                    ? `AI 인용 ${activeTape.quotedDb} dB`
                    : current.spec.minDb !== null
                      ? `공식 최저 ${current.spec.minDb} dB`
                      : `수치 없음 · ${quietAuditionDb} dB 가정`}
                </span>
              </button>
              <button
                type="button"
                className="mode-rocker-btn mode-loud"
                aria-pressed={activeMode === "operating"}
                onClick={() => handleModeSwitch("operating")}
              >
                <span className="mode-rocker-title">실제 가동 (최대)</span>
                <span className="mode-rocker-sub">
                  {current.spec.maxDb !== null
                    ? `공식 ${current.spec.maxDb} dB${activeLoudnessRatio ? ` · 약 ${activeLoudnessRatio}배` : ""}`
                    : `공식 미표기 · 참고 ${loudAuditionDb} dB`}
                </span>
              </button>
            </div>

            <button
              type="button"
              className={`btn-primary instant-play-btn ${isPlaying ? "btn-playing" : ""}`}
              onClick={handleToggleSound}
            >
              {isPlaying
                ? `소리 끄기 (${activeMode === "ai" ? "취침" : "실제 가동"} ${activeSoundDb}dB 재생 중)`
                : `바로 들어 보기 — ${activeMode === "ai" ? "취침" : "실제 가동"} 상대 차이 켜기`}
            </button>
            <div style={{ fontSize: "0.71rem", color: "var(--ink-muted)", textAlign: "center", lineHeight: 1.3 }}>
              ※ 두 모드의 상대 크기 차이 합성음 · 실제 제품 절대 음량·음색 아님 (기기별 스피커 차이 있음)
            </div>
          </div>

          {/* 3-Channel Digital Readout + Live Oscilloscope */}
          <div className="readout-strip">
            <div className="readout-cell">
              <div className="readout-label">
                <span className="dot-swatch dot-ink" aria-hidden="true" />
                AI 원문 수치
              </div>
              <div className={`readout-val ${activeTape?.status === "NO_NUMBER" ? "readout-val-danger" : ""}`}>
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
                    ? `${activeTape.modelName} 원문 인용`
                    : `${activeTape?.modelName ?? "AI"} 소음 수치 미언급`}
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
                <span className="dot-swatch dot-amber" aria-hidden="true" />
                야간 참고선 (40dB)
              </div>
              <div
                className={`readout-val ${
                  legalDelta === null ? "readout-val-warn" : legalDelta > 0 ? "readout-val-danger" : "readout-val-ok"
                }`}
              >
                {legalDelta !== null ? (legalDelta > 0 ? `+${legalDelta} dB` : `${legalDelta} dB`) : "판정 불가"}
              </div>
              <div className="readout-caption">
                {legalDelta !== null
                  ? legalDelta > 0
                    ? "층간소음 야간 참고선(40dB)보다 높음"
                    : "층간소음 야간 참고선(40dB) 이하"
                  : "제조사 최대 dB 미표기 · 문의 필요"}
              </div>
            </div>
          </div>

          <div className="scope-strip" aria-hidden="true">
            <span className="scope-label">
              {isPlaying
                ? `LIVE ${activeMode === "ai" ? "LOW" : "MAX"} · ${activeSoundDb}dB${
                    maskingTrack === "voice" ? " + MY VOICE" : maskingTrack === "lullaby" ? " + LULLABY" : ""
                  }`
                : "AUDIO STANDBY · 20–90 dB(A)"}
            </span>
            <canvas ref={scopeCanvasRef} width={360} height={26} className="scope-canvas" />
          </div>
        </div>

        {/* 11 PM Bedside Masking Lab & Room Baseline Deck */}
        <div className="control-deck">
          <div className="audio-action-row">
            <button
              type="button"
              className="btn-secondary"
              aria-pressed={maskingTrack === "lullaby"}
              onClick={handleToggleLullaby}
            >
              {maskingTrack === "lullaby" ? "밤 11시 자장가 끄기" : "+ 밤 11시 자장가 얹어 묻힘 듣기"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={recordingVoice}
              aria-pressed={maskingTrack === "voice"}
              onClick={handleRecordOwnVoice}
            >
              {recordingVoice
                ? "내 목소리 2.5초 녹음 중..."
                : maskingTrack === "voice"
                  ? "내 목소리 마스킹 끄기"
                  : voiceReady
                    ? "내 목소리 위에 가전 소리 덮기"
                    : "내 목소리 2.5초 녹음해 덮어보기"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={micMeasuring}
              onClick={handleMeasureMic}
            >
              {micMeasuring ? "방 측정 중..." : "내 방 상대 레벨 3초 재기"}
            </button>
          </div>

          <p className="honesty-note">
            <strong>청음·개인정보 안내:</strong> 두 모드의 <strong>상대 크기 차이</strong>를 흉내 낸 합성 소리입니다(실제
            절대 음압·음색 아님 · 폰 스피커 저주파 제한). 내 목소리·방 측정은 브라우저 메모리에서만 처리되며 서버로{" "}
            <strong>0바이트</strong> 전송됩니다.
            {isLoudSimulated &&
              ` 이 모델은 제조사 최대 dB가 미표기이므로 실제 가동 청음은 동급 참고치(${loudAuditionDb} dB) 기준 시뮬레이션입니다.`}
          </p>

          <div className="room-bar" role="group" aria-label="밤 11시 방 기준 및 시료 필터">
            <span className="room-bar-title">기준선:</span>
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
            {!compact && (
              <>
                <span className="room-bar-title" style={{ marginLeft: 4 }}>
                  시료:
                </span>
                <button
                  type="button"
                  className="room-chip"
                  aria-pressed={filter === "ALL"}
                  onClick={() => setFilter("ALL")}
                >
                  전체 {appliances.length}
                </button>
                <button
                  type="button"
                  className="room-chip"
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
                  className="room-chip"
                  aria-pressed={filter === "UNPUBLISHED"}
                  onClick={() => {
                    setFilter("UNPUBLISHED");
                    const first = appliances.find(
                      (a) => a.spec.specStatus === "MAX_UNPUBLISHED" || a.spec.specStatus === "BOTH_UNPUBLISHED"
                    );
                    if (first) handleSelectAppliance(first.spec.slug);
                  }}
                >
                  최대 dB 미표기{" "}
                  {
                    appliances.filter(
                      (a) => a.spec.specStatus === "MAX_UNPUBLISHED" || a.spec.specStatus === "BOTH_UNPUBLISHED"
                    ).length
                  }
                </button>
                <button
                  type="button"
                  className="room-chip"
                  aria-pressed={filter === "LOW_GAP_HONEST"}
                  onClick={() => {
                    setFilter("LOW_GAP_HONEST");
                    const first = appliances.find((a) => a.spec.specStatus === "LOW_GAP_HONEST");
                    if (first) handleSelectAppliance(first.spec.slug);
                  }}
                >
                  40dB 이하 {appliances.filter((a) => a.spec.specStatus === "LOW_GAP_HONEST").length}
                </button>
              </>
            )}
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

          <div className="tape-links">
            {activeTape && (
              <a href={genrankQuestionUrl(activeTape.questionSlug)} target="_blank" rel="noopener noreferrer">
                GenRank 질문 원문 ↗
              </a>
            )}
            <a href={genrankEntityUrl(current.spec.entitySlug)} target="_blank" rel="noopener noreferrer">
              GenRank 제품 페이지 ↗
            </a>
            <a href={genrankCategoryUrl(current.spec.categoryKey)} target="_blank" rel="noopener noreferrer">
              GenRank 카테고리 순위 ↗
            </a>
            <a href={current.spec.specSourceUrl} target="_blank" rel="noopener noreferrer">
              제조사 공식 출처 ↗
            </a>
            <a href={STATUTORY_NOISE_REFS.nightAirborneUrl} target="_blank" rel="noopener noreferrer">
              국가법령정보센터 40dB 기준 ↗
            </a>
            {!compact && <Link href={`/p/${current.spec.slug}`}>제품 정밀 판독표 →</Link>}
          </div>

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
            {copyFeedback && (
              <div className="copy-feedback" role="status">
                {copyFeedback}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
