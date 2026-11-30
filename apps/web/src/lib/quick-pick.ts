import type { PredictionAvailability, PredictionOptionsResult } from "./prediction-options";

/** One tappable side of a one-tap moneyline pick. Prices are decimal odds from a server-owned snapshot. */
export interface QuickPickSide {
  outcomeId: string;
  price: number;
  bookmaker: string;
}

export interface QuickPickOptions {
  availability: PredictionAvailability;
  reason: string;
  home: QuickPickSide | null;
  away: QuickPickSide | null;
}

export type QuickSide = "home" | "away";

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Reduce the full option tree to the best available moneyline price per team.
 * The publish API re-validates the chosen outcome, so this only selects a default.
 */
export function quickPickFromOptions(
  options: PredictionOptionsResult,
  home: { name: string; abbreviation: string },
  away: { name: string; abbreviation: string },
): QuickPickOptions {
  const moneyline = options.groups.find((group) => group.key === "MONEYLINE");
  const sideFor = (team: { name: string; abbreviation: string }): QuickPickSide | null => {
    const names = new Set([normalize(team.name), normalize(team.abbreviation)]);
    let best: QuickPickSide | null = null;
    for (const market of moneyline?.markets ?? []) {
      for (const outcome of market.outcomes) {
        if (!names.has(normalize(outcome.name))) continue;
        if (!best || outcome.price > best.price) best = { outcomeId: outcome.id, price: outcome.price, bookmaker: market.bookmaker };
      }
    }
    return best;
  };
  const homeSide = sideFor(home);
  const awaySide = sideFor(away);
  const open = options.availability === "AVAILABLE" && Boolean(homeSide && awaySide);
  return {
    availability: open ? "AVAILABLE" : options.availability === "AVAILABLE" ? "UNAVAILABLE" : options.availability,
    reason: open ? "" : options.availability === "AVAILABLE" ? "Moneyline prices are not available for this game yet." : options.reason,
    home: open ? homeSide : null,
    away: open ? awaySide : null,
  };
}

export function americanOdds(price: number): string {
  return price >= 2 ? `+${Math.round((price - 1) * 100)}` : `${Math.round(-100 / (price - 1))}`;
}

/** Implied win probability from decimal odds, rounded to whole percent (vig not removed). */
export function impliedPercent(price: number): number {
  return Math.round(100 / price);
}

export const CONSENSUS_MIN_PICKS = 5;
