import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = (searchParams.get("title") || "조용하다, 몇 dB?").slice(0, 48);
  const sub = (
    searchParams.get("sub") || "AI가 '조용하다'고 추천한 가전 답변에서 빠진 작동 모드와 dB를 대조"
  ).slice(0, 88);
  const badge = (searchParams.get("badge") || "GenRank 실시간 소음 조건 대조").slice(0, 36);
  const aiVal = (searchParams.get("ai") || "숫자 없음").slice(0, 20);
  const maxVal = (searchParams.get("max") || "49~72 dB").slice(0, 20);

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f4f1e8",
          padding: "42px",
          color: "#171a1c",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            backgroundColor: "#fbf9f2",
            border: "4px solid #171a1c",
            borderRadius: "14px",
            padding: "42px 48px",
          }}
        >
          {/* Top bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span
              style={{
                fontSize: "24px",
                fontWeight: 800,
                color: "#155c42",
                border: "2px solid #155c42",
                backgroundColor: "#e6f2ec",
                padding: "6px 16px",
                borderRadius: "6px",
              }}
            >
              {`${badge}`}
            </span>
            <span style={{ fontSize: "22px", fontWeight: 700, color: "#52575c" }}>
              {`SPL-01 · GenRank.com`}
            </span>
          </div>

          {/* Center Title */}
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <span style={{ fontSize: "58px", fontWeight: 900, lineHeight: 1.15 }}>{`${title}`}</span>
            <span style={{ fontSize: "27px", fontWeight: 500, color: "#52575c", lineHeight: 1.4 }}>{`${sub}`}</span>
          </div>

          {/* Dual Meter Comparison Boxes — vector circle dots (zero Unicode tofu!) */}
          <div style={{ display: "flex", gap: "24px", width: "100%" }}>
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#efeadd",
                border: "2.5px solid #171a1c",
                borderRadius: "8px",
                padding: "22px 26px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "14px",
                    height: "14px",
                    borderRadius: "999px",
                    backgroundColor: "#171a1c",
                  }}
                />
                <span style={{ fontSize: "20px", fontWeight: 700, color: "#52575c" }}>
                  {`검은 바늘 · AI 답변 원문`}
                </span>
              </div>
              <span
                style={{
                  fontSize: "46px",
                  fontWeight: 900,
                  marginTop: "10px",
                  color: aiVal.includes("없음") ? "#c22820" : "#171a1c",
                }}
              >
                {`${aiVal}`}
              </span>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#faeae8",
                border: "2.5px solid #c22820",
                borderRadius: "8px",
                padding: "22px 26px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "14px",
                    height: "14px",
                    borderRadius: "999px",
                    backgroundColor: "#c22820",
                  }}
                />
                <span style={{ fontSize: "20px", fontWeight: 700, color: "#52575c" }}>
                  {`붉은 바늘 · 제조사 실제 가동`}
                </span>
              </div>
              <span style={{ fontSize: "46px", fontWeight: 900, marginTop: "10px", color: "#c22820" }}>
                {`${maxVal}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    }
  );
}
