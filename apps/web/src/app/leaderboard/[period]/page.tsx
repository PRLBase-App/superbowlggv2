import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeaderboardBoard, type LeaderboardPeriod } from "@/components/leaderboard-board";
import { buildPageMetadata } from "@/lib/seo-titles";

const periodMap: Record<string, { value: LeaderboardPeriod; label: string }> = {
  weekly: { value: "weekly", label: "Weekly" },
  monthly: { value: "monthly", label: "Monthly" },
  season: { value: "season", label: "Season" },
  "all-time": { value: "allTime", label: "All-Time" },
};

export async function generateMetadata({ params }: { params: Promise<{ period: string }> }): Promise<Metadata> {
  const { period } = await params;
  const entry = periodMap[period];
  if (!entry) return { title: "Leaderboard not found", robots: { index: false, follow: false } };
  return buildPageMetadata({
    title: [`${entry.label} NFL Prediction Leaderboard`, ": Rankings & ROI"],
    description: `${entry.label} NFL predictor rankings based on settled picks, win accuracy, ROI and virtual units — join free to climb the board.`,
    canonical: `/leaderboard/${period}`,
  });
}

export const dynamic = "force-dynamic";

export default async function LeaderboardPeriodPage({ params }: { params: Promise<{ period: string }> }) {
  const { period } = await params;
  const entry = periodMap[period];
  if (!entry) notFound();
  return <LeaderboardBoard period={entry.value} />;
}
