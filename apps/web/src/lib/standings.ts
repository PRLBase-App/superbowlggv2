export type StandingTeam = {
  slug: string;
  name: string;
  shortName?: string | null;
  abbreviation: string;
  conference?: string | null;
  division?: string | null;
  primaryColor?: string | null;
  logoUrl?: string | null;
};

export type StandingRow = {
  id: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  streak?: string | null;
  divisionRank?: number | null;
  conferenceRank?: number | null;
  team: StandingTeam;
};

/** Winning percentage: ties count as half a win. Returns 0 when no games played. */
export function pct(w: number, l: number, t: number): number {
  const g = w + l + t;
  if (g === 0) return 0;
  return (w + t / 2) / g;
}

/**
 * Games behind the leader (standard NFL formula):
 * ((leaderW - w) + (l - leaderL) + (leaderT - t) / 2) / 2
 * Returns 0 for the leader itself.
 */
export function gamesBehind(
  w: number,
  l: number,
  t: number,
  leaderW: number,
  leaderL: number,
  leaderT: number,
): number {
  const gb = ((leaderW - w) + (l - leaderL) + (leaderT - t) / 2) / 2;
  return Math.max(0, Math.round(gb * 2) / 2);
}

/** Sort by: pct desc, wins desc, then point differential desc, then pointsFor desc. */
export function sortStandings<T extends StandingRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const diff = pct(b.wins, b.losses, b.ties) - pct(a.wins, a.losses, a.ties);
    if (diff !== 0) return diff;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const diffA = a.pointsFor - a.pointsAgainst;
    const diffB = b.pointsFor - b.pointsAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.pointsFor - a.pointsFor;
  });
}

export function formatPct(value: number): string {
  return value.toFixed(3).replace(/^0/, "");
}

export function formatGb(value: number): string {
  if (value === 0) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
