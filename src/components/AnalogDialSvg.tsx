"use client";

const MIN_SCALE = 20;
const MAX_SCALE = 90;
const LEGAL_NIGHT_DB = 40; // 공동주택 층간소음 규칙 별표 야간(22~06시) 공기전달 소음 기준 40 dB(A)

function dbToAngleDeg(db: number): number {
  const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, db));
  const t = (clamped - MIN_SCALE) / (MAX_SCALE - MIN_SCALE);
  return -160 + t * 140;
}

function polarToXY(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDb: number, endDb: number): string {
  const start = polarToXY(cx, cy, r, dbToAngleDeg(startDb));
  const end = polarToXY(cx, cy, r, dbToAngleDeg(endDb));
  const largeArc = Math.abs(dbToAngleDeg(endDb) - dbToAngleDeg(startDb)) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

export interface AnalogDialProps {
  aiDb: number | null;
  aiHasQuietClaim: boolean;
  officialMaxDb: number | null;
  officialMinDb: number | null;
  roomBaselineDb: number;
  activeMode: "ai" | "operating";
  isPlaying: boolean;
  activeSoundDb: number;
  productShortName: string;
}

export function AnalogDialSvg({
  aiDb,
  aiHasQuietClaim,
  officialMaxDb,
  officialMinDb,
  roomBaselineDb,
  activeMode,
  isPlaying,
  activeSoundDb,
  productShortName,
}: AnalogDialProps) {
  const cx = 240;
  const cy = 202;
  const rOuter = 166;
  const rBand = 150;
  const rTicksOut = 138;
  const rNeedleAi = 128;
  const rNeedleMax = 136;

  const majorTicks = [20, 30, 40, 50, 60, 70, 80, 90];
  const minorTicks: number[] = [];
  for (let v = 20; v <= 90; v += 2) {
    if (v % 10 !== 0) minorTicks.push(v);
  }

  const aiNeedleAngle = aiDb !== null ? dbToAngleDeg(aiDb) : -169;
  const aiTip = polarToXY(cx, cy, rNeedleAi, aiNeedleAngle);
  const aiTail = polarToXY(cx, cy, 20, aiNeedleAngle + 180);

  const maxAngle = officialMaxDb !== null ? dbToAngleDeg(officialMaxDb) : null;
  const maxTip = maxAngle !== null ? polarToXY(cx, cy, rNeedleMax, maxAngle) : null;
  const maxTail = maxAngle !== null ? polarToXY(cx, cy, 18, maxAngle + 180) : null;

  // Statutory 40 dB(A) Nighttime Legal Reference Line (공동주택 층간소음 규칙 별표)
  const legalAngle = dbToAngleDeg(LEGAL_NIGHT_DB);
  const legalIn = polarToXY(cx, cy, 110, legalAngle);
  const legalOut = polarToXY(cx, cy, rOuter + 2, legalAngle);

  // User Room Baseline Clearance Marker (Pine dashed)
  const roomAngle = dbToAngleDeg(roomBaselineDb);
  const roomInner = polarToXY(cx, cy, 114, roomAngle);
  const roomOuter = polarToXY(cx, cy, 158, roomAngle);

  const activeDot = polarToXY(cx, cy, rOuter, dbToAngleDeg(activeSoundDb));
  const minDot = officialMinDb !== null ? polarToXY(cx, cy, rBand, dbToAngleDeg(officialMinDb)) : null;

  const ariaSummary =
    aiDb === null && aiHasQuietClaim
      ? `${productShortName} 소음계: AI 답변에 dB 숫자 없음, 제조사 실제 가동 ${officialMaxDb !== null ? `${officialMaxDb}dB` : "공식 미표기"}, 야간 법정 기준 40dB`
      : `${productShortName} 소음계: AI 언급 ${aiDb !== null ? `${aiDb}dB` : "없음"}, 제조사 실제 가동 ${officialMaxDb !== null ? `${officialMaxDb}dB` : "공식 미표기"}, 야간 법정 기준 40dB`;

  return (
    <div className="dial-svg-wrap">
      <svg viewBox="0 0 480 238" className="dial-svg" role="img" aria-label={ariaSummary}>
        {/* Calibrated Scale Zone Arcs */}
        <path d={describeArc(cx, cy, rBand, 20, 30)} fill="none" stroke="#c3ddd0" strokeWidth="13" />
        <path d={describeArc(cx, cy, rBand, 30, 40)} fill="none" stroke="#dde7cf" strokeWidth="13" />
        <path d={describeArc(cx, cy, rBand, 40, 55)} fill="none" stroke="#ecd9b4" strokeWidth="13" />
        <path d={describeArc(cx, cy, rBand, 55, 75)} fill="none" stroke="#eec6be" strokeWidth="13" />
        <path d={describeArc(cx, cy, rBand, 75, 90)} fill="none" stroke="#dea198" strokeWidth="13" />

        {/* Outer Instrument Rim */}
        <path d={describeArc(cx, cy, rOuter, 20, 90)} fill="none" stroke="#1c2023" strokeWidth="1.8" />
        <path d={describeArc(cx, cy, 108, 20, 90)} fill="none" stroke="#cfc8b6" strokeWidth="1" />

        {/* Statutory 40 dB(A) Nighttime Reference Line */}
        <line
          x1={legalIn.x}
          y1={legalIn.y}
          x2={legalOut.x}
          y2={legalOut.y}
          stroke="#97580c"
          strokeWidth="2.4"
        />
        <text x="150" y="34" textAnchor="middle" fill="#97580c" fontSize="9.8" fontWeight="800">
          야간 참고선 40dB
        </text>

        {/* Unpublished Max Zone Dashed Arc */}
        {officialMaxDb === null && (
          <g>
            <path
              d={describeArc(cx, cy, rBand, 46, 68)}
              fill="none"
              stroke="#97580c"
              strokeWidth="4.2"
              strokeDasharray="6 4"
            />
            <g transform="translate(248, 114)">
              <rect x="0" y="0" width="134" height="25" rx="3" fill="#faf1df" stroke="#97580c" strokeWidth="1.6" />
              <text
                x="67"
                y="16"
                textAnchor="middle"
                fill="#97580c"
                fontSize="10.2"
                fontWeight="800"
                fontFamily="var(--font-mono)"
              >
                최대 dB 미표기 (?)
              </text>
            </g>
          </g>
        )}

        {/* Minor ticks */}
        {minorTicks.map((v) => {
          const ang = dbToAngleDeg(v);
          const p1 = polarToXY(cx, cy, rTicksOut, ang);
          const p2 = polarToXY(cx, cy, rTicksOut - 6, ang);
          return <line key={v} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#777d82" strokeWidth="1" />;
        })}

        {/* Major ticks + dB numerals */}
        {majorTicks.map((v) => {
          const ang = dbToAngleDeg(v);
          const p1 = polarToXY(cx, cy, rTicksOut + 4, ang);
          const p2 = polarToXY(cx, cy, rTicksOut - 12, ang);
          const lbl = polarToXY(cx, cy, rOuter + 14, ang);
          return (
            <g key={v}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#171a1c" strokeWidth="1.8" />
              <text
                x={lbl.x}
                y={lbl.y + 4}
                textAnchor="middle"
                fill={v === 40 ? "#97580c" : v >= 60 ? "#c22820" : "#171a1c"}
                fontSize="11.2"
                fontWeight={v === 40 ? "900" : "700"}
                fontFamily="var(--font-mono)"
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Zone Captions */}
        <text x="104" y="114" fill="#155c42" fontSize="9.2" fontWeight="700">
          WHO ≤30
        </text>
        <text x="242" y="86" textAnchor="middle" fill="#6d5620" fontSize="9.2" fontWeight="700">
          40dB 참고선 초과 구간
        </text>
        <text x="354" y="110" textAnchor="end" fill="#c22820" fontSize="9.2" fontWeight="700">
          강풍·청소기
        </text>

        {/* Room Baseline Clearance Line (Pine dashed) */}
        {roomBaselineDb !== LEGAL_NIGHT_DB && (
          <g>
            <line
              x1={roomInner.x}
              y1={roomInner.y}
              x2={roomOuter.x}
              y2={roomOuter.y}
              stroke="#155c42"
              strokeWidth="2.2"
              strokeDasharray="4 3"
            />
            <circle cx={roomOuter.x} cy={roomOuter.y} r="3.2" fill="#155c42" />
          </g>
        )}

        {/* Official Minimum Spec Pin */}
        {minDot && <circle cx={minDot.x} cy={minDot.y} r="3.8" fill="#fbf9f2" stroke="#171a1c" strokeWidth="1.8" />}

        {/* Resting Zero Pin for parked AI needle */}
        <circle cx="88" cy="178" r="3" fill="#777d82" />

        {/* Needle #1: Black Ink (GenRank Live AI Answer Needle) */}
        <g style={{ transition: "all 240ms ease-out" }}>
          <line
            x1={aiTail.x}
            y1={aiTail.y}
            x2={aiTip.x}
            y2={aiTip.y}
            stroke="#171a1c"
            strokeWidth={activeMode === "ai" ? "3.4" : "2.4"}
            strokeLinecap="round"
          />
          {aiDb !== null && <circle cx={aiTip.x} cy={aiTip.y} r="3.5" fill="#171a1c" />}
        </g>

        {/* Needle #2: Vermilion (Verified Official Operating/Max Needle) */}
        {maxTip && maxTail && (
          <g style={{ transition: "all 240ms ease-out" }}>
            <line
              x1={maxTail.x}
              y1={maxTail.y}
              x2={maxTip.x}
              y2={maxTip.y}
              stroke="#c22820"
              strokeWidth={activeMode === "operating" ? "3.6" : "2.6"}
              strokeLinecap="round"
            />
            <circle cx={maxTip.x} cy={maxTip.y} r="4" fill="#c22820" />
          </g>
        )}

        {/* Active Sound Indicator Marker on Outer Rim */}
        <circle
          cx={activeDot.x}
          cy={activeDot.y}
          r={isPlaying ? "6" : "4.5"}
          fill={activeMode === "operating" ? "#c22820" : "#171a1c"}
          stroke="#fffdf7"
          strokeWidth="2"
        />

        {/* Center Pivot Cap */}
        <circle cx={cx} cy={cy} r="12" fill="#171a1c" />
        <circle cx={cx} cy={cy} r="5.5" fill="#e6e0cf" />
        <line x1={cx - 4} y1={cy - 2} x2={cx + 4} y2={cy + 2} stroke="#52575c" strokeWidth="1.2" />

        {/* SIGNATURE MECHANICAL STAMP */}
        {aiDb === null && aiHasQuietClaim && (
          <g transform="translate(88, 122) rotate(-6)">
            <rect
              x="0"
              y="0"
              width="142"
              height="36"
              rx="3"
              fill="#faeae8"
              fillOpacity="0.96"
              stroke="#c22820"
              strokeWidth="2.3"
            />
            <text x="71" y="16" textAnchor="middle" fill="#c22820" fontSize="13" fontWeight="900">
              숫자 없음
            </text>
            <text x="71" y="29" textAnchor="middle" fill="#c22820" fontSize="9.2" fontWeight="700">
              AI 답변에 dB 조건 미기재
            </text>
          </g>
        )}

        {aiDb === null && !aiHasQuietClaim && (
          <g transform="translate(96, 126)">
            <rect x="0" y="0" width="128" height="28" rx="3" fill="#efeadd" stroke="#777d82" strokeWidth="1.5" />
            <text x="64" y="18" textAnchor="middle" fill="#52575c" fontSize="10" fontWeight="700">
              조용·dB 언급 없음
            </text>
          </g>
        )}

        {/* Compact Vector Swatch Legend Row */}
        <g transform="translate(18, 228)">
          <circle cx="5" cy="-3" r="4" fill="#171a1c" />
          <text x="14" y="1" fill="#171a1c" fontSize="9.8" fontWeight="700">
            AI 원문 수치
          </text>
        </g>
        <g transform="translate(114, 228)">
          <circle cx="5" cy="-3" r="4" fill="#c22820" />
          <text x="14" y="1" fill="#c22820" fontSize="9.8" fontWeight="700">
            제조사 실제 가동
          </text>
        </g>
        <g transform="translate(236, 228)">
          <line x1="0" y1="-3" x2="11" y2="-3" stroke="#97580c" strokeWidth="2.4" />
          <text x="16" y="1" fill="#97580c" fontSize="9.8" fontWeight="700">
            야간 참고선 40dB
          </text>
        </g>
        <g transform="translate(362, 228)">
          <line x1="0" y1="-3" x2="11" y2="-3" stroke="#155c42" strokeWidth="2.2" strokeDasharray="3 2" />
          <text x="16" y="1" fill="#155c42" fontSize="9.8" fontWeight="700">
            내 방({roomBaselineDb})
          </text>
        </g>
      </svg>
    </div>
  );
}
