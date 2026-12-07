/** Conservative NFL seeding: never break an unresolved tie using display order. */
export type PlayoffTeam = { id: string; conference: string; division: string; wins: number; losses: number; ties: number };
export type PlayoffGame = { homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number };
export type PlayoffSlot = { seed: number; candidates: string[]; reason: string };
const percentage = (t: Pick<PlayoffTeam, "wins" | "losses" | "ties">) => (t.wins + t.ties / 2) / Math.max(1, t.wins + t.losses + t.ties);

export interface PlayoffPictureOptions {
  /**
   * Resolve a tie the implemented tiebreakers cannot separate (later NFL steps: net points, net TDs, coin toss).
   * Simulations pass a random pick; published standings leave the tie unresolved.
   */
  resolveTie?: (teamIds: string[]) => string;
}

export function playoffPicture(teams: PlayoffTeam[], games: PlayoffGame[], options: PlayoffPictureOptions = {}): PlayoffSlot[] {
  const resolve = (group: PlayoffTeam[]): PlayoffTeam[] => {
    if (!options.resolveTie || group.length < 2) return group;
    const id = options.resolveTie(group.map((t) => t.id));
    return group.filter((t) => t.id === id).slice(0, 1);
  };
  const byId = new Map(teams.map(team => [team.id, team]));
  const opponents = (id: string) => games.filter(g => g.homeTeamId === id || g.awayTeamId === id);
  const opponent = (g: PlayoffGame, id: string) => g.homeTeamId === id ? g.awayTeamId : g.homeTeamId;
  const result = (g: PlayoffGame, id: string) => {
    const diff = g.homeTeamId === id ? g.homeScore - g.awayScore : g.awayScore - g.homeScore;
    return diff > 0 ? 1 : diff === 0 ? 0.5 : 0;
  };
  const record = (id: string, subset: PlayoffGame[]) => subset.length ? subset.reduce((n, g) => n + result(g, id), 0) / subset.length : null;
  const complete = teams.every(t => opponents(t.id).length === t.wins + t.losses + t.ties);

  function best(pool: PlayoffTeam[], division: boolean): PlayoffTeam[] {
    if (pool.length < 2) return pool;
    const max = Math.max(...pool.map(percentage));
    const tied = pool.filter(t => percentage(t) === max);
    if (tied.length < 2 || !complete) return resolve(tied);
    const ids = new Set(tied.map(t => t.id));
    if (!division && tied.length > 2) {
      const swept = tied.filter(t => {
        const head = opponents(t.id).filter(g => ids.has(opponent(g, t.id)));
        return new Set(head.map(g => opponent(g, t.id))).size === tied.length - 1 && head.every(g => result(g, t.id) === 0);
      });
      if (swept.length && swept.length < tied.length) return best(tied.filter(t => !swept.includes(t)), false);
    }
    const common = tied.map(t => new Set(opponents(t.id).map(g => opponent(g, t.id))))
      .reduce((a, b) => new Set([...a].filter(id => b.has(id))));
    const criteria: ((t: PlayoffTeam) => number | null)[] = [];
    // Multi-club wildcard head-to-head requires a sweep, not a partial record.
    criteria.push(t => {
      const head = opponents(t.id).filter(g => ids.has(opponent(g, t.id)));
      if (!division && tied.length > 2) {
        const faced = new Set(head.map(g => opponent(g, t.id)));
        return faced.size === tied.length - 1 && head.every(g => result(g, t.id) === 1) ? 1 : 0;
      }
      return record(t.id, head);
    });
    if (division) criteria.push(t => record(t.id, opponents(t.id).filter(g => byId.get(opponent(g, t.id))?.division === t.division)));
    const commonRecord = (t: PlayoffTeam) => {
      const shared = opponents(t.id).filter(g => common.has(opponent(g, t.id)));
      return !division && shared.length < 4 ? null : record(t.id, shared);
    };
    const conferenceRecord = (t: PlayoffTeam) => record(t.id, opponents(t.id).filter(g => byId.get(opponent(g, t.id))?.conference === t.conference));
    criteria.push(...(division ? [commonRecord, conferenceRecord] : [conferenceRecord, commonRecord]));
    const strength = (t: PlayoffTeam, victories: boolean) => {
      const played = opponents(t.id).filter(g => !victories || result(g, t.id) === 1);
      let won = 0, count = 0;
      for (const g of played) {
        const other = byId.get(opponent(g, t.id));
        if (!other) return null;
        won += other.wins + other.ties / 2;
        count += other.wins + other.losses + other.ties;
      }
      return count ? won / count : null;
    };
    criteria.push(t => strength(t, true), t => strength(t, false));
    for (const criterion of criteria) {
      const values = tied.map(criterion);
      // Missing observations cannot establish an advantage.
      if (values.some(v => v == null)) continue;
      const highest = Math.max(...values as number[]);
      const remaining = tied.filter((_, i) => values[i] === highest);
      if (remaining.length === 1) return remaining;
      if (remaining.length < tied.length) return best(remaining, division);
    }
    // Later NFL tiebreakers need league-wide rankings/net TDs. Leave tied unless a resolver is given.
    return resolve(tied);
  }

  const conference = teams[0]?.conference;
  if (!conference || new Set(teams.map(t => t.conference)).size !== 1) return [];
  const divisions = [...new Set(teams.map(t => t.division))];
  if (divisions.length !== 4) return [];
  const winners = divisions.map(d => best(teams.filter(t => t.division === d), true));
  if (winners.some(group => group.length !== 1)) {
    return [{ seed: 1, candidates: winners.flatMap(group => group.map(t => t.id)), reason: "Division winners are not fully resolved; playoff seeds are unavailable." }];
  }
  const slots: PlayoffSlot[] = [];
  let leaders = winners.flat() as PlayoffTeam[];
  for (let seed = 1; seed <= 4 && leaders.length; seed++) {
    const group = best(leaders, false);
    slots.push({ seed, candidates: group.map(t => t.id), reason: group.length === 1 ? "Division winner" : "Tied division winners; later tiebreakers unresolved" });
    if (group.length !== 1) return slots;
    leaders = leaders.filter(t => t.id !== group[0]!.id);
  }
  const winnerIds = new Set(winners.flat().map(t => t.id));
  let wildcards = teams.filter(t => !winnerIds.has(t.id));
  for (let seed = 5; seed <= 7 && wildcards.length; seed++) {
    const contenders = divisions.map(d => best(wildcards.filter(t => t.division === d), true));
    if (contenders.some(group => group.length > 1)) {
      slots.push({ seed, candidates: contenders.flat().map(t => t.id), reason: "Wildcard division tiebreaker unresolved" });
      break;
    }
    const group = best(contenders.flat(), false);
    slots.push({ seed, candidates: group.map(t => t.id), reason: group.length === 1 ? "Wild card" : "Wildcard tiebreaker unresolved" });
    if (group.length !== 1) break;
    wildcards = wildcards.filter(t => t.id !== group[0]!.id);
  }
  return slots;
}

// ─── Season simulation ────────────────────────────────────────────────────────

export type SimTeam = PlayoffTeam;
export type RemainingGame = { id: string; homeTeamId: string; awayTeamId: string; homeWinProbability: number };
export interface TeamOdds { playoff: number; division: number; seed1: number; seeds: number[] }
export interface RootingImpact { gameId: string; winnerId: string; loserId: string; ifWinner: number; ifLoser: number }
export interface SimulationResult { runs: number; odds: Map<string, TeamOdds>; rooting: Map<string, RootingImpact[]> }

/** Win probability from per-game point-differential ratings (home edge ~1.5 points, game SD ~13.5 points). */
export function ratingWinProbability(homeRating: number, awayRating: number, homeEdge = 1.5, sd = 13.5): number {
  const z = (homeRating - awayRating + homeEdge) / sd;
  // Normal CDF via the Abramowitz–Stegun erf approximation.
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  const p = 0.5 * (1 + Math.sign(z) * erf);
  return Math.min(0.97, Math.max(0.03, p));
}

/**
 * Per-game point differential shrunk toward the league mean: games / (games + priorGames), so three early
 * blowouts count for less than twelve games of evidence. Capped at ±10 points per game.
 */
export function teamRatings(teams: Array<{ id: string }>, finals: PlayoffGame[], priorGames = 5): Map<string, number> {
  const totals = new Map(teams.map((t) => [t.id, { diff: 0, games: 0 }]));
  for (const game of finals) {
    const home = totals.get(game.homeTeamId);
    const away = totals.get(game.awayTeamId);
    // One-score margins beyond 24 points add little signal; cap blowouts.
    const margin = Math.max(-24, Math.min(24, game.homeScore - game.awayScore));
    if (home) { home.diff += margin; home.games += 1; }
    if (away) { away.diff -= margin; away.games += 1; }
  }
  return new Map([...totals].map(([id, t]) => {
    if (!t.games) return [id, 0];
    const rating = (t.diff / t.games) * (t.games / (t.games + priorGames));
    return [id, Math.max(-10, Math.min(10, rating))];
  }));
}

/** Seeded PRNG so a run is reproducible for a given state. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Monte Carlo of the remaining regular season with the implemented NFL tiebreakers.
 * `rootingGames` limits the conditional "root for" analysis (e.g. next week's games).
 */
export function simulatePlayoffOdds(input: { teams: SimTeam[]; played: PlayoffGame[]; remaining: RemainingGame[]; runs: number; seed?: number; rootingGames?: string[] }): SimulationResult {
  const random = mulberry32(input.seed ?? 20261207);
  const odds = new Map(input.teams.map((t) => [t.id, { playoff: 0, division: 0, seed1: 0, seeds: Array(8).fill(0) as number[] }]));
  const rootingIds = new Set(input.rootingGames ?? []);
  const rootingGames = input.remaining.filter((g) => rootingIds.has(g.id));
  // counts[teamId][gameId] = { homeWins, homeWinsMade, awayWins, awayWinsMade }
  const conditional = new Map<string, Map<string, { home: number; homeMade: number; away: number; awayMade: number }>>();
  for (const team of input.teams) conditional.set(team.id, new Map(rootingGames.map((g) => [g.id, { home: 0, homeMade: 0, away: 0, awayMade: 0 }])));
  const conferences = [...new Set(input.teams.map((t) => t.conference))];

  for (let run = 0; run < input.runs; run++) {
    const records = new Map(input.teams.map((t) => [t.id, { ...t }]));
    const games: PlayoffGame[] = input.played.slice();
    const homeWon = new Map<string, boolean>();
    for (const game of input.remaining) {
      const home = random() < game.homeWinProbability;
      homeWon.set(game.id, home);
      const winner = records.get(home ? game.homeTeamId : game.awayTeamId);
      const loser = records.get(home ? game.awayTeamId : game.homeTeamId);
      if (winner) winner.wins += 1;
      if (loser) loser.losses += 1;
      games.push({ homeTeamId: game.homeTeamId, awayTeamId: game.awayTeamId, homeScore: home ? 1 : 0, awayScore: home ? 0 : 1 });
    }
    const made = new Set<string>();
    for (const conference of conferences) {
      const slots = playoffPicture([...records.values()].filter((t) => t.conference === conference), games, { resolveTie: (ids) => ids[Math.floor(random() * ids.length)]! });
      for (const slot of slots) {
        const id = slot.candidates[0];
        if (!id || slot.candidates.length !== 1) continue;
        const entry = odds.get(id)!;
        entry.playoff += 1;
        entry.seeds[slot.seed] = (entry.seeds[slot.seed] ?? 0) + 1;
        if (slot.seed <= 4) entry.division += 1;
        if (slot.seed === 1) entry.seed1 += 1;
        made.add(id);
      }
    }
    for (const [teamId, byGame] of conditional) {
      const inPlayoffs = made.has(teamId) ? 1 : 0;
      for (const game of rootingGames) {
        const counts = byGame.get(game.id)!;
        if (homeWon.get(game.id)) { counts.home += 1; counts.homeMade += inPlayoffs; } else { counts.away += 1; counts.awayMade += inPlayoffs; }
      }
    }
  }

  const share = (n: number) => n / Math.max(1, input.runs);
  const result = new Map<string, TeamOdds>();
  for (const [id, entry] of odds) result.set(id, { playoff: share(entry.playoff), division: share(entry.division), seed1: share(entry.seed1), seeds: entry.seeds.map(share) });
  const rooting = new Map<string, RootingImpact[]>();
  const teamConference = new Map(input.teams.map((t) => [t.id, t.conference]));
  for (const [teamId, byGame] of conditional) {
    const impacts: RootingImpact[] = [];
    for (const game of rootingGames) {
      const c = byGame.get(game.id)!;
      if (!c.home || !c.away) continue;
      const homeRate = c.homeMade / c.home;
      const awayRate = c.awayMade / c.away;
      const own = game.homeTeamId === teamId || game.awayTeamId === teamId;
      if (!own) {
        // Other games only count when they can matter (a team from the same conference plays) and the swing is
        // larger than simulation noise (two standard errors); otherwise the list fills with random cross-conference games.
        const conference = teamConference.get(teamId);
        if (teamConference.get(game.homeTeamId) !== conference && teamConference.get(game.awayTeamId) !== conference) continue;
        const se = Math.sqrt((homeRate * (1 - homeRate)) / c.home + (awayRate * (1 - awayRate)) / c.away);
        if (Math.abs(homeRate - awayRate) < 2 * se) continue;
      }
      const homeBetter = homeRate >= awayRate;
      impacts.push({
        gameId: game.id,
        winnerId: homeBetter ? game.homeTeamId : game.awayTeamId,
        loserId: homeBetter ? game.awayTeamId : game.homeTeamId,
        ifWinner: homeBetter ? homeRate : awayRate,
        ifLoser: homeBetter ? awayRate : homeRate,
      });
    }
    rooting.set(teamId, impacts.sort((a, b) => (b.ifWinner - b.ifLoser) - (a.ifWinner - a.ifLoser)));
  }
  return { runs: input.runs, odds: result, rooting };
}
