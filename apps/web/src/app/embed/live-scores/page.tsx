import type { Metadata } from "next";
import { EmbedFrame } from "@/components/embed-shell";
import { getEmbedLicense } from "@/lib/widget-license";
import { EmbedLiveScores } from "@/components/embed-live-scores";
import { parseEmbedLimit, parseEmbedScoresMode, parseEmbedTheme } from "@/lib/embed";
import { getTickerItems } from "@/lib/ticker";

export const metadata: Metadata = {
  title: "Live NFL Scores Widget",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function EmbedLiveScoresPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; key?: string; limit?: string; mode?: string }>;
}) {
  const sp = await searchParams;
  const license = await getEmbedLicense(sp.key);
  const theme = parseEmbedTheme(sp.theme);
  const limit = parseEmbedLimit(sp.limit, 6, 1, 12);
  const mode = parseEmbedScoresMode(sp.mode);
  const items = await getTickerItems();
  const hasLive = items.some((item) => item.status === "LIVE");

  return (
    <EmbedFrame
      license={license}
      theme={theme}
      title="NFL Live Scoreboard & Odds"
      badge={hasLive ? undefined : "Live Slate"}
      live={hasLive}
      href="/nfl/scores"
      ctaLabel="All NFL Scores & Odds"
    >
      <EmbedLiveScores initialItems={items} limit={limit} mode={mode} />
    </EmbedFrame>
  );
}
