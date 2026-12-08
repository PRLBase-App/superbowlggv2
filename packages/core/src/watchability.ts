/**
 * Spoiler-free "worth watching" rating for a finished game, 1 (skippable) to 5 (must watch). It never says who won:
 * it only weighs how close the game stayed, overtime, a fourth-quarter turnaround, scoring and how much the win
 * probability swung.
 */

import { parseLineScores } from "./squares";

export type Watchability = 1 | 2 | 3 | 4 | 5;
export const WATCHABILITY_LEVELS: readonly Watchability[] = [1, 2, 3, 4, 5];

export interface WatchabilityInput {
  homeScore: number;
  awayScore: number;
  /** Final period number (5+ means overtime) when line scores are missing. */
  quarter?: number | null;
  /** `{ home: number[], away: number[] }` points per period. */
  lineScores?: unknown;
  /** Home win probability in percent over the game (ESPN series, possibly downsampled). */
  winProbability?: unknown;
}

function homeWinSeries(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((point) => (typeof point === "number" ? point : point && typeof point === "object" ? Number((point as { homeWinPct?: unknown }).homeWinPct) : NaN))
    .filter((pct) => Number.isFinite(pct) && pct >= 0 && pct <= 100);
}

/** Sum of win-probability changes in whole games (ESPN's "excitement index" idea on a 0–1 scale). */
export function winProbabilitySwing(value: unknown): number | null {
  const series = homeWinSeries(value);
  if (series.length < 10) return null;
  let swing = 0;
  for (let i = 1; i < series.length; i += 1) swing += Math.abs(series[i]! - series[i - 1]!) / 100;
  return swing;
}

export function watchability(game: WatchabilityInput): Watchability {
  const margin = Math.abs(game.homeScore - game.awayScore);
  const total = game.homeScore + game.awayScore;
  const lines = parseLineScores(game.lineScores);
  const periods = lines ? Math.min(lines.home.length, lines.away.length) : 0;
  const overtime = lines ? periods > 4 : (game.quarter ?? 0) > 4;
  let points = 0;

  if (margin <= 3) points += 3;
  else if (margin <= 8) points += 2;
  else if (margin <= 14) points += 1;
  if (overtime) points += 3;
  if (total >= 55) points += 1;

  // The team ahead after three quarters (or a tie) did not end up winning.
  if (lines && periods >= 4) {
    const sum = (values: number[]) => values.slice(0, 3).reduce((acc, value) => acc + value, 0);
    const afterThree = Math.sign(sum(lines.home) - sum(lines.away));
    const final = Math.sign(game.homeScore - game.awayScore);
    if (afterThree !== final && final !== 0) points += 2;
  }

  const swing = winProbabilitySwing(game.winProbability);
  if (swing !== null) {
    // Calibrated on 2026 regular-season games with the stored series (55–80 points, smoother than ESPN's full one):
    // roughly the top 10 %, 25 % and half of games.
    if (swing >= 3.5) points += 3;
    else if (swing >= 2.8) points += 2;
    else if (swing >= 2.0) points += 1;
  }

  // About 30 / 22 / 25 / 17 / 7 % of games from 1 to 5 on that sample.
  return points >= 8 ? 5 : points >= 6 ? 4 : points >= 3 ? 3 : points >= 1 ? 2 : 1;
}

export function watchabilityStars(value: number): string {
  const stars = Math.max(1, Math.min(5, Math.round(value)));
  return "★".repeat(stars) + "☆".repeat(5 - stars);
}
