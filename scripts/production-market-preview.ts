import { readFileSync, writeFileSync } from "node:fs";
import { previewNflMarketMappings, type MappingGame } from "../apps/worker/src/market-mappings";

async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error("Supply an owned public schedule projection and output JSON path");
  const snapshot = JSON.parse(readFileSync(input, "utf8")) as { observedAt: string; games: Array<Omit<MappingGame, "scheduledAt"> & { scheduledAt: string }> };
  const games = snapshot.games.map((game) => ({ ...game, scheduledAt: new Date(game.scheduledAt) }));
  const now = new Date();
  const result = await previewNflMarketMappings(games, now);
  writeFileSync(output, JSON.stringify({ observedAt: now.toISOString(), scheduleSnapshotAt: snapshot.observedAt, ...result, scope: "Identical bounded provider discovery against a public owned schedule projection; no database mutation, quote, wallet or trading action" }, null, 2) + "\n");
  console.log(JSON.stringify({ complete: result.complete, verifiedCandidateOutcomes: result.candidates.length, ownedGames: new Set(result.candidates.map((row) => row.gameId)).size }));
}
main().catch(() => { console.error("Read-only market discovery preview unavailable"); process.exitCode = 1; });
