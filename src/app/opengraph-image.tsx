import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt =
  "GlobePlay: explore Earth through play, with quizzes, sourced expeditions and daily challenges.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Reuse the installed instrument typeface. No request data or network fonts.
const font = readFile(
  join(
    process.cwd(),
    "node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff",
  ),
);
export default async function SocialImage() {
  const fontData = await font;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#020617",
        color: "#f5f7ff",
        fontFamily: "IBM Plex Mono",
        padding: 64,
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 620,
          gap: 24,
        }}
      >
        <div style={{ display: "flex", fontSize: 20, color: "#4b8dff" }}>
          GLOBEPLAY / WORLD WORKSPACE
        </div>
        <div style={{ display: "flex", fontSize: 64 }}>
          Explore Earth through play.
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#a8b4cc" }}>
          Geography quizzes. Sourced expeditions. Daily challenges.
        </div>
        <div style={{ display: "flex", fontSize: 16, color: "#a8b4cc" }}>
          EXPLORE · QUIZ · EXPEDITIONS · RANKINGS
        </div>
      </div>
      <svg width="360" height="440" viewBox="0 0 360 440" aria-hidden="true">
        <circle
          cx="180"
          cy="220"
          r="156"
          fill="#071127"
          stroke="#4b8dff"
          strokeWidth="2"
        />
        <ellipse
          cx="180"
          cy="220"
          rx="68"
          ry="156"
          fill="none"
          stroke="#20345c"
          strokeWidth="2"
        />
        <ellipse
          cx="180"
          cy="220"
          rx="156"
          ry="60"
          fill="none"
          stroke="#20345c"
          strokeWidth="2"
        />
        <path d="M24 220H336M180 64V376" stroke="#345184" strokeWidth="2" />
        <circle cx="236" cy="171" r="12" fill="#4b8dff" />
        <path
          d="M236 143V156M236 186V199M208 171H221M251 171H264"
          stroke="#79a9ff"
          strokeWidth="2"
        />
      </svg>
    </div>,
    {
      ...size,
      fonts: [
        { name: "IBM Plex Mono", data: fontData, weight: 400, style: "normal" },
      ],
    },
  );
}
