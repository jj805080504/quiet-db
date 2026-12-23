"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  downloadSundayAlarmIcs,
  loadSavedPins,
  removePin,
  savePin,
  type SavedMeterPin,
} from "@/lib/clipboardStorage";
import { genrankEntityUrl } from "@/lib/genrank-urls";
import type { AuditedApplianceItem } from "@/lib/service";

export function ClipboardLogView({
  appliances,
  weekStart,
}: {
  appliances: AuditedApplianceItem[];
  weekStart: string;
}) {
  const [pins, setPins] = useState<SavedMeterPin[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setPins(loadSavedPins());
    setLoaded(true);
  }, []);

  const handleQuickAdd = (item: AuditedApplianceItem) => {
    const next = savePin({
      slug: item.spec.slug,
      name: item.spec.name,
      deviceType: item.spec.deviceType,
      savedWeekStart: weekStart,
      savedAiStatus: item.primaryTape?.status ?? "NO_QUIET_CLAIM",
      savedAiQuotedDb: item.primaryTape?.quotedDb ?? null,
      savedOfficialMaxDb: item.spec.maxDb,
      savedRoomBaselineDb: 38,
      savedAtIso: new Date().toISOString(),
    });
    setPins(next);
  };

  const handleRemove = (slug: string) => {
    setPins(removePin(slug));
  };

  return (
    <div>
      {!loaded ? (
        <div className="status-banner">저장된 측정 기록지를 불러오는 중입니다…</div>
      ) : pins.length === 0 ? (
        <section className="status-banner" role="status">
          <h2 className="status-banner-title">아직 꽂아 둔 가전이 없습니다</h2>
          <p className="status-banner-body">
            구매 후보 가전을 기록지에 꽂아 두면, 매주 일요일 GenRank.com 새 측정이 올라올 때{" "}
            <strong>“숫자 없음”이던 AI 답변에 dB가 새로 붙었는지</strong>와 순위 변화를 자동으로 비교합니다.
          </p>
          <div className="status-banner-actions">
            <Link href="/" className="btn-secondary">
              소음계에서 직접 고르기
            </Link>
          </div>
        </section>
      ) : (
        <ul className="list-ledger" aria-label="저장된 가전 측정 기록">
          {pins.map((pin) => {
            const live = appliances.find((a) => a.spec.slug === pin.slug);
            const liveStatus = live?.primaryTape?.status ?? pin.savedAiStatus;
            const liveDb = live?.primaryTape?.quotedDb ?? null;
            const weekChanged = pin.savedWeekStart !== weekStart;
            const statusChanged = liveStatus !== pin.savedAiStatus || liveDb !== pin.savedAiQuotedDb;

            return (
              <li key={pin.slug} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/p/${pin.slug}`} className="list-item-link">
                    {pin.name}
                  </Link>
                  <div className="list-item-meta">
                    저장 시점: <span className="mono">{pin.savedWeekStart}</span> (
                    {pin.savedAiQuotedDb !== null ? `${pin.savedAiQuotedDb} dB` : "숫자 없음"}) · 이번 주{" "}
                    <span className="mono">{weekStart}</span> (
                    {liveDb !== null ? `${liveDb} dB` : "숫자 없음"}) · 내 방 기준 {pin.savedRoomBaselineDb}
                  </div>
                </div>
                <div className="list-item-right">
                  <span
                    className={`stamp-badge ${
                      statusChanged ? "stamp-ok" : weekChanged ? "stamp-warn" : ""
                    }`}
                  >
                    {statusChanged
                      ? "AI 답변 수치 변화 감지"
                      : weekChanged
                        ? "새 주차 · 변화 없음"
                        : "이번 주 기록 완료"}
                  </span>
                  {live && (
                    <a
                      href={genrankEntityUrl(live.spec.entitySlug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary"
                    >
                      GenRank ↗
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => downloadSundayAlarmIcs(pin.name, `/p/${pin.slug}`)}
                  >
                    일요일 알림
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => handleRemove(pin.slug)}>
                    빼기
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className="ledger-section">
        <p className="section-kicker">QUICK PIN · 구매 후보 빠른 추가</p>
        <h2 className="section-heading">이번 주 AI가 “조용하다”고 추천한 가전 바로 꽂기</h2>
        <p className="section-desc">
          버튼을 누르면 브라우저 로컬 저장소에만 기록되며 서버로 개인정보가 전송되지 않습니다.
        </p>
        <ul className="list-ledger">
          {appliances.slice(0, 8).map((item) => {
            const already = pins.some((p) => p.slug === item.spec.slug);
            return (
              <li key={item.spec.slug} className="list-ledger-item">
                <div className="list-item-main">
                  <Link href={`/p/${item.spec.slug}`} className="list-item-link">
                    {item.spec.name}
                  </Link>
                  <div className="list-item-meta">
                    {item.spec.deviceType} · 공식 최저 {item.spec.minDb !== null ? `${item.spec.minDb}dB` : "미표기"} ↔
                    최대 {item.spec.maxDb !== null ? `${item.spec.maxDb}dB` : "미표기"}
                  </div>
                </div>
                <div className="list-item-right">
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-pressed={already}
                    onClick={() => handleQuickAdd(item)}
                  >
                    {already ? "기록지 갱신" : "기록지에 꽂기"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
