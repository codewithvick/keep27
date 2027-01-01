import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#FAFAFA",
          backgroundImage:
            "radial-gradient(rgba(17, 17, 17, 0.08) 1.5px, transparent 1.5px)",
          backgroundSize: "26px 26px",
          padding: "56px 64px",
          fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
          color: "#111111",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        {/* Left column: Brand & Editorial Copy */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: "100%",
            maxWidth: "630px",
          }}
        >
          {/* Logo row */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "14px",
                backgroundColor: "#111111",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FAFAFA",
                fontSize: "22px",
                fontWeight: 700,
                letterSpacing: "-0.04em",
              }}
            >
              27
            </div>
            <span
              style={{
                fontSize: "30px",
                fontWeight: 700,
                letterSpacing: "-0.04em",
                color: "#111111",
              }}
            >
              keep27
            </span>
          </div>

          {/* Headline */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div
              style={{
                fontSize: "62px",
                fontWeight: 600,
                lineHeight: 1.05,
                letterSpacing: "-0.035em",
                color: "#111111",
              }}
            >
              Keep the days you actually lived.
            </div>
            <div
              style={{
                fontSize: "24px",
                lineHeight: 1.45,
                color: "#525252",
                fontWeight: 400,
              }}
            >
              A quiet personal journal for daily wins, spoken reflections,
              gentle goals, and weekly recaps.
            </div>
          </div>

          {/* Pills */}
          <div style={{ display: "flex", gap: "12px" }}>
            {["Daily Wins", "Voice Notes", "Gentle Goals", "Weekly Recaps"].map((label) => (
              <div
                key={label}
                style={{
                  padding: "8px 18px",
                  borderRadius: "9999px",
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E5E5E5",
                  fontSize: "16px",
                  fontWeight: 500,
                  color: "#404040",
                }}
              >
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Right column: Editorial Recap Card Mockup */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "390px",
            height: "470px",
            borderRadius: "32px",
            backgroundColor: "#111111",
            color: "#FAFAFA",
            padding: "36px",
            justifyContent: "space-between",
            boxShadow: "0 28px 60px -18px rgba(17, 17, 17, 0.32)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontSize: "14px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#A3A3A3",
              }}
            >
              WEEKLY RECAP
            </span>
            <span
              style={{
                padding: "6px 14px",
                borderRadius: "9999px",
                backgroundColor: "rgba(255,255,255,0.12)",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              27d streak
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <span
              style={{
                fontSize: "64px",
                fontWeight: 600,
                letterSpacing: "-0.04em",
                lineHeight: 1,
              }}
            >
              14 Wins
            </span>
            <span style={{ fontSize: "20px", color: "#A3A3A3" }}>
              5 voice reflections · 4 goals kept
            </span>
          </div>

          {/* Minimal waveform bars */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              height: "52px",
              padding: "12px 16px",
              borderRadius: "18px",
              backgroundColor: "rgba(255,255,255,0.08)",
            }}
          >
            {[26, 44, 68, 42, 84, 58, 92, 64, 48, 76, 38, 62, 46, 30, 52, 72, 40, 28].map(
              (h, idx) => (
                <div
                  key={idx}
                  style={{
                    width: "6px",
                    height: `${Math.round((h / 100) * 32)}px`,
                    borderRadius: "9999px",
                    backgroundColor: idx < 11 ? "#FAFAFA" : "rgba(255,255,255,0.3)",
                  }}
                />
              )
            )}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid rgba(255,255,255,0.12)",
              paddingTop: "18px",
              fontSize: "15px",
              color: "#A3A3A3",
            }}
          >
            <span>Tone: Calm &amp; Focused</span>
            <span style={{ color: "#FAFAFA", fontWeight: 600 }}>keep27.app</span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
