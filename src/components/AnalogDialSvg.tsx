"use client";

const MIN_SCALE = 20;
const MAX_SCALE = 90;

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
  const cy = 220;
  const rOuter = 178;
  const rBand = 160;
  const rTicksOut = 148;
  const rNeedleAi = 136;
  const rNeedleMax = 144;

  const majorTicks = [20, 30, 40, 50, 60, 70, 80, 90];
  const minorTicks: number[] = [];
  for (let v = 20; v <= 90; v += 2) {
    if (v % 10 !== 0) minorTicks.push(v);
  }

  const aiNeedleAngle = aiDb !== null ? dbToAngleDeg(aiDb) : -169;
  const aiTip = polarToXY(cx, cy, rNeedleAi, aiNeedleAngle);
  const aiTail = polarToXY(cx, cy, 22, aiNeedleAngle + 180);

  const maxAngle = officialMaxDb !== null ? dbToAngleDeg(officialMaxDb) : null;
  const maxTip = maxAngle !== null ? polarToXY(cx, cy, rNeedleMax, maxAngle) : null;
  const maxTail = maxAngle !== null ? polarToXY(cx, cy, 20, maxAngle + 180) : null;

  const roomAngle = dbToAngleDeg(roomBaselineDb);
  const roomInner = polarToXY(cx, cy, 120, roomAngle);
  const roomOuter = polarToXY(cx, cy, 168, roomAngle);

  const activeDot = polarToXY(cx, cy, rOuter, dbToAngleDeg(activeSoundDb));
  const minDot = officialMinDb !== null ? polarToXY(cx, cy, rBand, dbToAngleDeg(officialMinDb)) : null;

  const ariaSummary =
    aiDb === null && aiHasQuietClaim
      ? `${productShortName} 소음계: AI 답변에 dB 숫자 없음, 제조사 실제 가동 ${officialMaxDb !== null ? `${officialMaxDb}dB` : "공식 미표기"}`
      : `${productShortName} 소음계: AI 언급 ${aiDb !== null ? `${aiDb}dB` : "없음"}, 제조사 실제 가동 ${officialMaxDb !== null ? `${officialMaxDb}dB` : "공식 미표기"}`;

  return (
    <div className="dial-svg-wrap">
      <svg viewBox="0 0 480 262" className="dial-svg" role="img" aria-label={ariaSummary}>
        {/* Calibrated Scale Zone Arcs */}
        <path d={describeArc(cx, cy, rBand, 20, 35)} fill="none" stroke="#c8dfd3" strokeWidth="14" />
        <path d={describeArc(cx, cy, rBand, 35, 55)} fill="none" stroke="#eadcb9" strokeWidth="14" />
        <path d={describeArc(cx, cy, rBand, 55, 75)} fill="none" stroke="#eec7bf" strokeWidth="14" />
        <path d={describeArc(cx, cy, rBand, 75, 90)} fill="none" stroke="#dfa29a" strokeWidth="14" />

        {/* Outer Instrument Rim */}
        <path d={describeArc(cx, cy, rOuter, 20, 90)} fill="none" stroke="#1c2023" strokeWidth="1.8" />
        <path d={describeArc(cx, cy, 114, 20, 90)} fill="none" stroke="#cfc8b6" strokeWidth="1" />

        {/* Unpublished Max Zone Dashed Arc on the band edge + non-overlapping centered pill */}
        {officialMaxDb === null && (
          <g>
            <path
              d={describeArc(cx, cy, rBand, 46, 68)}
              fill="none"
              stroke="#97580c"
              strokeWidth="4.5"
              strokeDasharray="6 4"
            />
            <g transform="translate(248, 128)">
              <rect
                x="0"
                y="0"
                width="136"
                height="26"
                rx="3"
                fill="#faf1df"
                stroke="#97580c"
                strokeWidth="1.6"
              />
              <text
                x="68"
                y="17"
                textAnchor="middle"
                fill="#97580c"
                fontSize="10.5"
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
          const p2 = polarToXY(cx, cy, rTicksOut - 7, ang);
          return <line key={v} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#777d82" strokeWidth="1" />;
        })}

        {/* Major ticks + dB numerals */}
        {majorTicks.map((v) => {
          const ang = dbToAngleDeg(v);
          const p1 = polarToXY(cx, cy, rTicksOut + 4, ang);
          const p2 = polarToXY(cx, cy, rTicksOut - 13, ang);
          const lbl = polarToXY(cx, cy, rOuter + 14, ang);
          return (
            <g key={v}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#171a1c" strokeWidth="1.8" />
              <text
                x={lbl.x}
                y={lbl.y + 4}
                textAnchor="middle"
                fill={v >= 60 ? "#c22820" : "#171a1c"}
                fontSize="11.5"
                fontWeight="700"
                fontFamily="var(--font-mono)"
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Clean non-overlapping Zone Captions */}
        <text x="122" y="122" fill="#155c42" fontSize="9.5" fontWeight="700">
          취침·도서관
        </text>
        <text x="240" y="96" textAnchor="middle" fill="#6d5620" fontSize="9.5" fontWeight="700">
          일상 가동 (40~55 dB)
        </text>
        <text x="360" y="122" textAnchor="end" fill="#c22820" fontSize="9.5" fontWeight="700">
          강풍·청소기
        </text>

        {/* Room Baseline Clearance Line (Pine dashed) */}
        <line
          x1={roomInner.x}
          y1={roomInner.y}
          x2={roomOuter.x}
          y2={roomOuter.y}
          stroke="#155c42"
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
        <circle cx={roomOuter.x} cy={roomOuter.y} r="3.5" fill="#155c42" />

        {/* Official Minimum Spec Pin */}
        {minDot && <circle cx={minDot.x} cy={minDot.y} r="4" fill="#fbf9f2" stroke="#171a1c" strokeWidth="1.8" />}

        {/* Resting Zero Pin for parked AI needle */}
        <circle cx="80" cy="194" r="3" fill="#777d82" />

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

        {/* Center Mechanical Pivot Cap */}
        <circle cx={cx} cy={cy} r="13" fill="#171a1c" />
        <circle cx={cx} cy={cy} r="6" fill="#e6e0cf" />
        <line x1={cx - 4} y1={cy - 2} x2={cx + 4} y2={cy + 2} stroke="#52575c" strokeWidth="1.2" />

        {/* Meter Face Model Serial Label (positioned cleanly below stamp zone) */}
        <text
          x={cx}
          y="196"
          textAnchor="middle"
          fill="#777d82"
          fontSize="9.5"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          SPL RELATIVE MONITOR · dB(A)
        </text>

        {/* SIGNATURE MECHANICAL STAMP — clean, crisp, zero overlap */}
        {aiDb === null && aiHasQuietClaim && (
          <g transform="translate(88, 134) rotate(-6)">
            <rect
              x="0"
              y="0"
              width="146"
              height="38"
              rx="3"
              fill="#faeae8"
              fillOpacity="0.96"
              stroke="#c22820"
              strokeWidth="2.4"
            />
            <text x="73" y="17" textAnchor="middle" fill="#c22820" fontSize="13.5" fontWeight="900">
              숫자 없음
            </text>
            <text x="73" y="31" textAnchor="middle" fill="#c22820" fontSize="9.5" fontWeight="700">
              AI 답변에 dB 조건 미기재
            </text>
          </g>
        )}

        {aiDb === null && !aiHasQuietClaim && (
          <g transform="translate(96, 138)">
            <rect x="0" y="0" width="132" height="30" rx="3" fill="#efeadd" stroke="#777d82" strokeWidth="1.6" />
            <text x="66" y="19" textAnchor="middle" fill="#52575c" fontSize="10.5" fontWeight="700">
              조용·dB 언급 없음
            </text>
          </g>
        )}

        {/* Vector Swatch Legend Row (zero Unicode glyph issues) */}
        <g transform="translate(22, 248)">
          <circle cx="5" cy="-3" r="4" fill="#171a1c" />
          <text x="14" y="1" fill="#171a1c" fontSize="10" fontWeight="700">
            검은 바늘: AI 답변 수치
          </text>
        </g>
        <g transform="translate(174, 248)">
          <circle cx="5" cy="-3" r="4" fill="#c22820" />
          <text x="14" y="1" fill="#c22820" fontSize="10" fontWeight="700">
            붉은 바늘: 제조사 가동 스펙
          </text>
        </g>
        <g transform="translate(342, 248)">
          <line x1="0" y1="-3" x2="12" y2="-3" stroke="#155c42" strokeWidth="2.2" strokeDasharray="3 2" />
          <text x="17" y="1" fill="#155c42" fontSize="10" fontWeight="700">
            녹색선: 내 방 추정({roomBaselineDb})
          </text>
        </g>
      </svg>
    </div>
  );
}
