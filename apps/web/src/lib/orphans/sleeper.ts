/** Sleeper's public API: no key, read-only. Only dynasty leagues (settings.type 2) can list orphan teams. */
const SLEEPER = "https://api.sleeper.app/v1";
const TIMEOUT_MS = 8_000;
export const DYNASTY_TYPE = 2;

export interface SleeperLeague {
  id: string;
  name: string;
  season: string;
  type: number;
  totalRosters: number;
  status: string;
}

export interface OrphanCheck {
  league: SleeperLeague;
  orphanRosterIds: number[];
}

export type OrphanCheckError = "NOT_FOUND" | "NOT_DYNASTY" | "NO_ORPHANS" | "UNAVAILABLE";

/** Pulls the league id out of a plain id or any sleeper.com/leagues/<id> link. */
export function parseSleeperLeagueId(input: string): string | null {
  const trimmed = input.trim();
  const fromUrl = /sleeper\.com\/leagues\/(\d{6,25})/i.exec(trimmed);
  if (fromUrl) return fromUrl[1]!;
  return /^\d{6,25}$/.test(trimmed) ? trimmed : null;
}

/** Orphans are rosters without an owner. Sleeper marks them with a null owner_id. */
export function findOrphanRosterIds(rosters: Array<{ roster_id?: unknown; owner_id?: unknown }>): number[] {
  return rosters
    .filter((roster) => roster.owner_id === null || roster.owner_id === undefined || roster.owner_id === "")
    .map((roster) => Number(roster.roster_id))
    .filter((id) => Number.isInteger(id) && id > 0);
}

async function getSleeper(path: string): Promise<unknown | "NOT_FOUND" | null> {
  try {
    const response = await fetch(`${SLEEPER}${path}`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status === 404) return "NOT_FOUND";
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

/** Checks a league on Sleeper: it must exist, be a dynasty league, and have at least one orphan roster. */
export async function checkOrphanLeague(leagueId: string): Promise<{ ok: true; value: OrphanCheck } | { ok: false; error: OrphanCheckError }> {
  const raw = await getSleeper(`/league/${leagueId}`);
  if (raw === "NOT_FOUND") return { ok: false, error: "NOT_FOUND" };
  if (!raw || typeof raw !== "object") return { ok: false, error: "UNAVAILABLE" };
  const data = raw as Record<string, unknown>;
  const settings = (data.settings ?? {}) as Record<string, unknown>;
  const league: SleeperLeague = {
    id: String(data.league_id ?? leagueId),
    name: String(data.name ?? "Sleeper league").slice(0, 120),
    season: String(data.season ?? ""),
    type: Number(settings.type ?? 0),
    totalRosters: Number(data.total_rosters ?? 0),
    status: String(data.status ?? ""),
  };
  if (league.type !== DYNASTY_TYPE) return { ok: false, error: "NOT_DYNASTY" };
  const rosters = await getSleeper(`/league/${leagueId}/rosters`);
  if (!Array.isArray(rosters)) return { ok: false, error: "UNAVAILABLE" };
  const orphanRosterIds = findOrphanRosterIds(rosters as Array<{ roster_id?: unknown; owner_id?: unknown }>);
  if (orphanRosterIds.length === 0) return { ok: false, error: "NO_ORPHANS" };
  return { ok: true, value: { league, orphanRosterIds } };
}

export const ORPHAN_ERROR_TEXT: Record<OrphanCheckError, string> = {
  NOT_FOUND: "We could not find that Sleeper league. Check the league link or ID.",
  NOT_DYNASTY: "Only dynasty leagues can be listed here. Redraft and keeper leagues are not supported.",
  NO_ORPHANS: "This league has no orphan team right now, so there is nothing to list.",
  UNAVAILABLE: "Sleeper did not answer in time. Try again in a few minutes.",
};
