import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SUPER_BOWLS, superBowlRoman } from "@/lib/super-bowl-data";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

/** Original, event-specific artwork for the Super Bowl hub and its Event schema. */
export default async function SuperBowlOpenGraphImage() {
  const latest = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const [logo] = await Promise.all([
    readFile(join(process.cwd(), "public", "android-chrome-192x192.png")),
  ]);
  const logoDataUri = `data:image/png;base64,${logo.toString("base64")}`;
  const name = `Super Bowl ${superBowlRoman(latest.number)}`;
  const date = latest.scheduledDate
    ? new Date(`${latest.scheduledDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
    : "Date to be announced";

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, color: "white", background: "linear-gradient(135deg, #0f3b2e 0%, #131520 55%, #0d1b3d 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 800 }}>
        <img src={logoDataUri} width="64" height="64" alt="" style={{ borderRadius: 14 }} />
        <div style={{ display: "flex" }}>superbowl<span style={{ color: "#4f7dff" }}>.gg</span></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 92, lineHeight: 1, fontWeight: 900, letterSpacing: "-0.04em" }}>{name}</div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 38, color: "#9dd3ff", fontWeight: 700 }}>{date}</div>
        <div style={{ display: "flex", marginTop: 14, fontSize: 32, color: "#cbd5e1" }}>{latest.venue} · {latest.city}</div>
      </div>
      <div style={{ display: "flex", fontSize: 28, color: "#cbd5e1" }}>NFL championship · live odds · history · predictions</div>
    </div>,
    size,
  );
}
