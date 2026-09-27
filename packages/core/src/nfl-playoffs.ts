/** Conservative NFL seeding: never break an unresolved tie using display order. */
export type PlayoffTeam = { id: string; conference: string; division: string; wins: number; losses: number; ties: number };
export type PlayoffGame = { homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number };
export type PlayoffSlot = { seed: number; candidates: string[]; reason: string };
const percentage = (t: Pick<PlayoffTeam, "wins" | "losses" | "ties">) => (t.wins + t.ties / 2) / Math.max(1, t.wins + t.losses + t.ties);

export function playoffPicture(teams: PlayoffTeam[], games: PlayoffGame[]): PlayoffSlot[] {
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
    if (tied.length < 2 || !complete) return tied;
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
    // Later NFL tiebreakers need league-wide rankings/net TDs. Leave tied.
    return tied;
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
