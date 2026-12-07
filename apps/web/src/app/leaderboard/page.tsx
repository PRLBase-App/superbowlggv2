import type { Metadata } from "next";
import { LeaderboardBoard } from "@/components/leaderboard-board";
import { buildPageMetadata } from "@/lib/seo-titles";

export const metadata: Metadata = buildPageMetadata({
  title: ["NFL Prediction Leaderboard", ": Top Pickers & ROI"],
  description: "Top NFL predictors ranked by settled pick accuracy, ROI, points and units across weekly, monthly, season and all-time leaderboards.",
  canonical: "/leaderboard/all-time",
});

export const revalidate = 60;

export default function LeaderboardPage() {
  return <LeaderboardBoard period="allTime" />;
}
