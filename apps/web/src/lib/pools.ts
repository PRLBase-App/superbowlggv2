import { randomBytes } from "node:crypto";
import { cache } from "react";
import { bracketResults, isCompleteField, parseBracketScoring, rankBrackets, type BracketPicks, type BracketResults, type BracketRound, type BracketScoring, type FieldSeed } from "@sbgg/core";
import { prisma } from "@sbgg/db";

/** Free organizers: one pool of up to 10 members. SBGG+: up to 50 pools with 500 members each. */
export const POOL_LIMITS = { free: { pools: 1, members: 10 }, plus: { pools: 50, members: 500 } } as const;
export const poolLimits = (plus: boolean) => (plus ? POOL_LIMITS.plus : POOL_LIMITS.free);

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** 8-character invite code without look-alike characters. */
export function newPoolCode(): string {
  return Array.from(randomBytes(8), (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

export function isPoolCode(value: string): boolean {
  return /^[a-z2-9]{8}$/.test(value);
}

export const TEAM_SELECT = { id: true, name: true, shortName: true, abbreviation: true, slug: true, logoUrl: true, primaryColor: true } as const;
export type BracketTeam = { id: string; name: string; shortName: string; abbreviation: string; slug: string; logoUrl: string | null; primaryColor: string | null };

export interface PlayoffFieldView {
  season: number;
  seeds: FieldSeed[];
  teams: Record<string, BracketTeam>;
  final: boolean;
  lockAt: Date | null;
}

/** The bracket season: the current NFL season (its playoffs are in January). */
export const currentPoolSeason = cache(async (): Promise<number> => {
  const season = await prisma.season.findFirst({ where: { isCurrent: true, league: { slug: "NFL" } }, orderBy: { year: "desc" }, select: { year: true } });
  return season?.year ?? new Date().getUTCFullYear();
});

export const getPlayoffField = cache(async (season: number): Promise<PlayoffFieldView | null> => {
  const row = await prisma.playoffField.findUnique({ where: { season } });
  const seeds = (row?.seeds as FieldSeed[] | undefined) ?? [];
  if (!row || !isCompleteField(seeds)) return null;
  const teams = await prisma.team.findMany({ where: { id: { in: seeds.map((seed) => seed.teamId) } }, select: TEAM_SELECT });
  return { season, seeds, teams: Object.fromEntries(teams.map((team) => [team.id, team])), final: row.final, lockAt: row.lockAt };
});

/** Picks can be made once the field is final and until the first Wild Card kickoff. */
export function bracketWindow(field: PlayoffFieldView | null, now = new Date()): "waiting" | "open" | "locked" {
  if (!field?.final) return "waiting";
  if (field.lockAt && now >= field.lockAt) return "locked";
  return "open";
}

export async function loadBracketResults(field: PlayoffFieldView): Promise<BracketResults> {
  const ids = field.seeds.map((seed) => seed.teamId);
  const games = await prisma.game.findMany({
    where: { seasonType: "POST", season: { year: field.season }, homeTeamId: { in: ids }, awayTeamId: { in: ids } },
    select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true, status: true, scheduledAt: true },
  });
  return bracketResults(field.seeds, games.map((game) => ({ ...game, final: game.status === "FINAL" })));
}

export const getPool = cache(async (code: string) => {
  if (!isPoolCode(code)) return null;
  return prisma.pool.findUnique({
    where: { code },
    include: {
      owner: { select: { id: true, name: true, profile: { select: { username: true, displayName: true } } } },
      members: { orderBy: { joinedAt: "asc" }, include: { user: { select: { id: true, name: true, profile: { select: { username: true, displayName: true } } } } } },
    },
  });
});
export type PoolWithMembers = NonNullable<Awaited<ReturnType<typeof getPool>>>;

export function displayName(user: { name: string | null; profile: { username: string; displayName: string | null } | null }): string {
  return user.profile?.displayName || user.profile?.username || user.name || "Player";
}

export function poolScoring(pool: { scoring: unknown }): BracketScoring {
  return parseBracketScoring(pool.scoring);
}

export function poolStandings(pool: PoolWithMembers, results: BracketResults) {
  const entries = pool.members.map((member) => ({
    userId: member.userId,
    name: displayName(member.user),
    picks: (member.picks as BracketPicks | null) ?? {},
    tiebreaker: member.tiebreaker,
    complete: Boolean(member.submittedAt),
    paid: member.paid,
    paymentNote: member.paymentNote,
  }));
  return rankBrackets(entries, results, poolScoring(pool));
}

/** Results in a shape the client bracket can take as props. */
export interface ClientBracketResults { won: Record<string, BracketRound[]>; eliminated: string[] }
export function clientResults(results: BracketResults): ClientBracketResults {
  return { won: Object.fromEntries([...results.won].map(([teamId, rounds]) => [teamId, [...rounds]])), eliminated: [...results.eliminated] };
}

/** Pools the user belongs to this season, newest first. */
export async function listMyPools(userId: string, season: number) {
  return prisma.poolMember.findMany({
    where: { userId, pool: { season } },
    orderBy: { joinedAt: "desc" },
    select: { submittedAt: true, pool: { select: { code: true, name: true, type: true, ownerId: true, _count: { select: { members: true } } } } },
  });
}

export async function poolMessages(poolId: string) {
  return prisma.poolMessage.findMany({
    where: { poolId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, body: true, createdAt: true, userId: true, user: { select: { name: true, profile: { select: { username: true, displayName: true } } } } },
  });
}
