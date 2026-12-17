import { describe, expect, it } from "vitest";
import { BYE_SEEDS, FIELD_SIZE, chalkPicks, championOf, pairBySeed, playoffRounds, type Seed } from "@/lib/cfb/playoff24";

const field: Seed[] = Array.from({ length: FIELD_SIZE }, (_, index) => ({ seed: index + 1, teamId: `t${index + 1}`, name: `Team ${index + 1}`, abbreviation: `T${index + 1}` }));

describe("24-team playoff bracket", () => {
  it("pairs the best remaining seed with the worst", () => {
    const pairs = pairBySeed(field.slice(8)).map(([a, b]) => [a.seed, b.seed]);
    expect(pairs[0]).toEqual([9, 24]);
    expect(pairs[7]).toEqual([16, 17]);
  });

  it("gives seeds 1 to 8 a bye in the first round", () => {
    const first = playoffRounds(field, {})[0]!;
    expect(first.games).toHaveLength(8);
    const playing = first.games.flatMap((game) => [game.a.seed, game.b.seed]);
    for (let seed = 1; seed <= BYE_SEEDS; seed += 1) expect(playing).not.toContain(seed);
  });

  it("plays 23 games in total", () => {
    const rounds = playoffRounds(field, chalkPicks(field));
    expect(rounds.reduce((sum, round) => sum + round.games.length, 0)).toBe(23);
    expect(rounds.every((round) => round.available)).toBe(true);
  });

  it("does not guess later rounds before earlier picks are made", () => {
    const rounds = playoffRounds(field, {});
    expect(rounds[1]!.available).toBe(false);
    expect(rounds[1]!.games).toHaveLength(0);
  });

  it("crowns the top seed when every game goes to the better seed", () => {
    expect(championOf(playoffRounds(field, chalkPicks(field)))?.seed).toBe(1);
  });

  it("re-pairs the second round by seed once the first round is complete", () => {
    const picks: Record<string, string> = {};
    for (let index = 0; index < 8; index += 1) picks[`r1-${index}`] = `t${9 + index}`;
    const second = playoffRounds(field, picks)[1]!;
    expect(second.available).toBe(true);
    expect(second.games[0]!.a.seed).toBe(1);
    expect(second.games[0]!.b.seed).toBe(16);
  });
});
