/**
 * 24-team College Football Playoff bracket, as proposed for the 2027 season: seeds 1–8 get a first-round bye,
 * seeds 9–24 play first-round games, and every later round re-pairs the remaining teams by seed
 * (best remaining seed plays the worst). Second-round pairing is an assumption until the official format is published.
 */

export interface Seed {
  seed: number;
  teamId: string;
  name: string;
  abbreviation: string;
  logo?: string | null;
  record?: string | null;
}

export interface BracketGame {
  id: string;
  a: Seed;
  b: Seed;
  winnerId: string | null;
}

export interface BracketRound {
  key: string;
  label: string;
  available: boolean;
  games: BracketGame[];
}

export const ROUND_LABELS = ["First round", "Second round", "Quarterfinals", "Semifinals", "Championship"] as const;
export const BYE_SEEDS = 8;
export const FIELD_SIZE = 24;

/** Top-and-bottom pairing by seed: 1 vs last, 2 vs second-last, and so on. */
export function pairBySeed(teams: Seed[]): Array<[Seed, Seed]> {
  const sorted = [...teams].sort((x, y) => x.seed - y.seed);
  const pairs: Array<[Seed, Seed]> = [];
  for (let i = 0; i < sorted.length / 2; i += 1) pairs.push([sorted[i]!, sorted[sorted.length - 1 - i]!]);
  return pairs;
}

/** The field in seed order (1–24), ignoring anything beyond 24. */
export function fieldFrom(teams: Seed[]): Seed[] {
  return [...teams].sort((x, y) => x.seed - y.seed).slice(0, FIELD_SIZE);
}

/**
 * Builds all five rounds from the field and the user's picks (gameId → winning teamId).
 * A round is only available once every game of the previous round has a winner, so later pairings never guess.
 */
export function playoffRounds(field: Seed[], picks: Record<string, string>): BracketRound[] {
  const seeds = fieldFrom(field);
  const rounds: BracketRound[] = [];
  let entrants: Seed[] = seeds.filter((team) => team.seed > BYE_SEEDS);
  const carriedByes: Seed[] = seeds.filter((team) => team.seed <= BYE_SEEDS);

  for (let index = 0; index < ROUND_LABELS.length; index += 1) {
    const previous = rounds[index - 1];
    const available = !previous || previous.games.every((game) => game.winnerId !== null);
    if (index > 0 && !available) {
      rounds.push({ key: `r${index + 1}`, label: ROUND_LABELS[index]!, available: false, games: [] });
      continue;
    }
    if (index > 0 && previous) {
      const winners = previous.games.map((game) => (game.winnerId === game.a.teamId ? game.a : game.b));
      entrants = index === 1 ? [...winners, ...carriedByes] : winners;
    }
    const games: BracketGame[] = pairBySeed(entrants).map(([a, b], gameIndex) => {
      const id = `r${index + 1}-${gameIndex}`;
      const pick = picks[id];
      const winnerId = pick === a.teamId || pick === b.teamId ? pick! : null;
      return { id, a, b, winnerId };
    });
    rounds.push({ key: `r${index + 1}`, label: ROUND_LABELS[index]!, available: true, games });
  }
  return rounds;
}

/** Every game picked by seed order: the "chalk" projection used for the default view and for tests. */
export function chalkPicks(field: Seed[]): Record<string, string> {
  const picks: Record<string, string> = {};
  for (let guard = 0; guard < ROUND_LABELS.length; guard += 1) {
    const rounds = playoffRounds(field, picks);
    for (const round of rounds) {
      for (const game of round.games) {
        if (game.winnerId === null) picks[game.id] = game.a.seed < game.b.seed ? game.a.teamId : game.b.teamId;
      }
    }
  }
  return picks;
}

export function championOf(rounds: BracketRound[]): Seed | null {
  const final = rounds[ROUND_LABELS.length - 1]?.games[0];
  if (!final?.winnerId) return null;
  return final.a.teamId === final.winnerId ? final.a : final.b;
}
