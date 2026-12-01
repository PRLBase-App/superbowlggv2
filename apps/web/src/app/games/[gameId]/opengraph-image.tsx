import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { prisma } from "@sbgg/db";
import { marketsFor } from "@/lib/ticker";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

const ET = "America/New_York";

/** Social preview per game: matchup, kickoff/TV or live/final score, and the market price. */
export default async function GameOpenGraphImage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const [logo, game] = await Promise.all([
    readFile(join(process.cwd(), "public", "android-chrome-192x192.png")),
    prisma.game.findUnique({ where: { id: gameId }, include: { homeTeam: true, awayTeam: true } }),
  ]);
  const logoDataUri = `data:image/png;base64,${logo.toString("base64")}`;
  const market = game ? (await marketsFor([game.id], new Date())).get(game.id) : undefined;
  const status = game?.status;
  const headline = !game ? "NFL game center" : `${game.awayTeam.shortName} @ ${game.homeTeam.shortName}`;
  const detail = !game ? "" : status === "FINAL" ? `FINAL · ${game.awayTeam.abbreviation} ${game.awayScore} – ${game.homeScore} ${game.homeTeam.abbreviation}`
    : status === "LIVE" ? `LIVE · ${game.awayTeam.abbreviation} ${game.awayScore} – ${game.homeScore} ${game.homeTeam.abbreviation}${game.quarter ? ` · Q${game.quarter}` : ""}`
      : `${game.scheduledAt.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: ET })} ET${game.broadcast ? ` · ${game.broadcast}` : ""}`;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, color: "white", background: "linear-gradient(135deg, #0f3b2e 0%, #131520 55%, #0d1b3d 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 800 }}>
        <img src={logoDataUri} width="64" height="64" alt="" style={{ borderRadius: 14 }} />
        <div style={{ display: "flex" }}>superbowl<span style={{ color: "#4f7dff" }}>.gg</span></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 84, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1 }}>{headline}</div>
        <div style={{ marginTop: 22, fontSize: 36, color: status === "LIVE" ? "#fda4af" : "#9dd3ff", fontWeight: 700 }}>{detail}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 30 }}>
        <div style={{ display: "flex", color: "#cbd5e1" }}>Free one-tap pick · live odds · game center</div>
        {market ? <div style={{ display: "flex", padding: "10px 22px", borderRadius: 16, background: "rgba(62,125,213,0.25)", color: "#bfdbfe", fontWeight: 800 }}>Polymarket: {market.team} {market.cents}¢</div> : null}
      </div>
    </div>,
    size,
  );
}
