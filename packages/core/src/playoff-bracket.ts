/**
 * NFL playoff bracket pools: the 14-team field, matchups that follow each entry's own picks (the Divisional round is
 * reseeded: the 1 seed hosts the lowest remaining seed), validation and scoring against real results.
 */

export type BracketConference = "AFC" | "NFC";
export type BracketRound = "WC" | "DIV" | "CONF" | "SB";
export interface FieldSeed { teamId: string; conference: BracketConference; seed: number }

export const BRACKET_SLOTS = [
  "AFC-WC1", "AFC-WC2", "AFC-WC3", "NFC-WC1", "NFC-WC2", "NFC-WC3",
  "AFC-DIV1", "AFC-DIV2", "NFC-DIV1", "NFC-DIV2",
  "AFC-CONF", "NFC-CONF",
  "SB",
] as const;
export type BracketSlot = (typeof BRACKET_SLOTS)[number];
export type BracketPicks = Partial<Record<BracketSlot, string>>;
export type BracketScoring = Record<BracketRound, number>;

export const BRACKET_ROUNDS: readonly BracketRound[] = ["WC", "DIV", "CONF", "SB"];
export const DEFAULT_BRACKET_SCORING: BracketScoring = { WC: 1, DIV: 2, CONF: 4, SB: 8 };

export function slotRound(slot: BracketSlot): BracketRound {
  if (slot === "SB") return "SB";
  if (slot.endsWith("CONF")) return "CONF";
  return slot.includes("DIV") ? "DIV" : "WC";
}

/** A complete field: seeds 1–7 in both conferences, each team once. */
export function isCompleteField(field: FieldSeed[]): boolean {
  const ids = new Set(field.map((row) => row.teamId));
  return ids.size === 14 && (["AFC", "NFC"] as const).every((conference) => [1, 2, 3, 4, 5, 6, 7].every((seed) => field.some((row) => row.conference === conference && row.seed === seed)));
}

type Pair = [string | null, string | null];

/** Matchups for every slot given the picks made so far (higher seed first; null where earlier picks are missing). */
export function bracketMatchups(field: FieldSeed[], picks: BracketPicks): Record<BracketSlot, Pair> {
  const seedOf = new Map(field.map((row) => [row.teamId, row.seed]));
  const team = (conference: BracketConference, seed: number) => field.find((row) => row.conference === conference && row.seed === seed)?.teamId ?? null;
  const ordered = (a: string | null, b: string | null): Pair => {
    if (a && b && (seedOf.get(b) ?? 99) < (seedOf.get(a) ?? 99)) return [b, a];
    return [a, b];
  };
  const out = {} as Record<BracketSlot, Pair>;
  for (const conference of ["AFC", "NFC"] as const) {
    const wc: Array<[BracketSlot, number, number]> = [[`${conference}-WC1`, 2, 7], [`${conference}-WC2`, 3, 6], [`${conference}-WC3`, 4, 5]];
    for (const [slot, high, low] of wc) out[slot] = [team(conference, high), team(conference, low)];
    const winners = wc.map(([slot]) => {
      const pick = picks[slot];
      return pick && out[slot].includes(pick) ? pick : null;
    });
    const top = team(conference, 1);
    if (winners.every(Boolean)) {
      const bySeed = (winners as string[]).sort((a, b) => (seedOf.get(a) ?? 99) - (seedOf.get(b) ?? 99));
      out[`${conference}-DIV1`] = [top, bySeed[2]!];
      out[`${conference}-DIV2`] = [bySeed[0]!, bySeed[1]!];
    } else {
      out[`${conference}-DIV1`] = [top, null];
      out[`${conference}-DIV2`] = [null, null];
    }
    const div = [`${conference}-DIV1`, `${conference}-DIV2`] as const;
    const [d1, d2] = div.map((slot) => {
      const pick = picks[slot];
      return pick && out[slot].includes(pick) ? pick : null;
    });
    out[`${conference}-CONF`] = ordered(d1 ?? null, d2 ?? null);
  }
  const champion = (conference: BracketConference) => {
    const pick = picks[`${conference}-CONF`];
    return pick && out[`${conference}-CONF`].includes(pick) ? pick : null;
  };
  out.SB = [champion("AFC"), champion("NFC")];
  return out;
}

/** Drops picks that no longer fit (a team knocked out by an earlier pick). */
export function sanitizePicks(field: FieldSeed[], picks: BracketPicks): BracketPicks {
  const clean: BracketPicks = {};
  for (const slot of BRACKET_SLOTS) {
    const pick = picks[slot];
    if (!pick) continue;
    const matchups = bracketMatchups(field, clean);
    if (matchups[slot].includes(pick)) clean[slot] = pick;
  }
  return clean;
}

export function isCompleteBracket(field: FieldSeed[], picks: BracketPicks): boolean {
  const clean = sanitizePicks(field, picks);
  return BRACKET_SLOTS.every((slot) => Boolean(clean[slot]));
}

export interface PostseasonGame { homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number; final: boolean; scheduledAt: Date }
export interface BracketResults {
  /** Rounds each team has won. */
  won: Map<string, Set<BracketRound>>;
  eliminated: Set<string>;
  /** Total points of the Super Bowl once it is final. */
  superBowlTotal: number | null;
  champion: string | null;
}

/**
 * Real results. A team's n-th playoff win is its n-th round from where it started (the 1 seed starts in the
 * Divisional round), so the schedule's week labels are not needed.
 */
export function bracketResults(field: FieldSeed[], games: PostseasonGame[]): BracketResults {
  const seedOf = new Map(field.map((row) => [row.teamId, row.seed]));
  const won = new Map<string, Set<BracketRound>>();
  const eliminated = new Set<string>();
  let superBowlTotal: number | null = null;
  let champion: string | null = null;
  const played = games.filter((game) => game.final && seedOf.has(game.homeTeamId) && seedOf.has(game.awayTeamId) && game.homeScore !== game.awayScore).sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
  for (const game of played) {
    const winner = game.homeScore > game.awayScore ? game.homeTeamId : game.awayTeamId;
    const loser = winner === game.homeTeamId ? game.awayTeamId : game.homeTeamId;
    const rounds = won.get(winner) ?? new Set<BracketRound>();
    const start = seedOf.get(winner) === 1 ? 1 : 0;
    const round = BRACKET_ROUNDS[Math.min(start + rounds.size, 3)]!;
    rounds.add(round);
    won.set(winner, rounds);
    eliminated.add(loser);
    if (round === "SB") {
      superBowlTotal = game.homeScore + game.awayScore;
      champion = winner;
    }
  }
  return { won, eliminated, superBowlTotal, champion };
}

export interface BracketScore { points: number; maxPoints: number; correct: number; decided: number }

/** Points for picks whose team won that round; max adds every pick whose team is still alive. */
export function scoreBracket(picks: BracketPicks, results: BracketResults, scoring: BracketScoring = DEFAULT_BRACKET_SCORING): BracketScore {
  let points = 0;
  let pending = 0;
  let correct = 0;
  let decided = 0;
  for (const slot of BRACKET_SLOTS) {
    const pick = picks[slot];
    if (!pick) continue;
    const round = slotRound(slot);
    const value = scoring[round] ?? 0;
    if (results.won.get(pick)?.has(round)) {
      points += value;
      correct += 1;
      decided += 1;
    } else if (results.eliminated.has(pick)) {
      decided += 1;
    } else {
      pending += value;
    }
  }
  return { points, maxPoints: points + pending, correct, decided };
}

export interface RankedEntry<T> { entry: T; rank: number; score: BracketScore; tiebreakerDiff: number | null }

/** Standings: points, then (once the Super Bowl is final) the closest total-points guess; equal entries share a rank. */
export function rankBrackets<T extends { picks: BracketPicks; tiebreaker: number | null }>(entries: T[], results: BracketResults, scoring: BracketScoring = DEFAULT_BRACKET_SCORING): Array<RankedEntry<T>> {
  const scored = entries.map((entry) => ({
    entry,
    score: scoreBracket(entry.picks, results, scoring),
    tiebreakerDiff: results.superBowlTotal !== null && entry.tiebreaker !== null ? Math.abs(entry.tiebreaker - results.superBowlTotal) : null,
  }));
  const key = (row: (typeof scored)[number]) => [-row.score.points, row.tiebreakerDiff ?? Number.MAX_SAFE_INTEGER, -row.score.maxPoints] as const;
  scored.sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
  let rank = 0;
  return scored.map((row, index) => {
    const previous = scored[index - 1];
    if (!previous || previous.score.points !== row.score.points || previous.tiebreakerDiff !== row.tiebreakerDiff) rank = index + 1;
    return { ...row, rank };
  });
}

/** Validates organizer-chosen points per round (whole numbers 0–100). */
export function parseBracketScoring(value: unknown): BracketScoring {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out = { ...DEFAULT_BRACKET_SCORING };
  for (const round of BRACKET_ROUNDS) {
    const raw = Number(source[round]);
    if (Number.isInteger(raw) && raw >= 0 && raw <= 100) out[round] = raw;
  }
  return out;
}
