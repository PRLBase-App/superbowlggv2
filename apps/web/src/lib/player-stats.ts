import type { PlayerGameStats } from "@sbgg/db";
import { sumObserved } from "@sbgg/core";

type StatKey = keyof Pick<PlayerGameStats,
  "completions" | "attempts" | "passingYards" | "passingTds" | "interceptions" | "passingSacks" |
  "carries" | "rushingYards" | "rushingTds" | "targets" | "receptions" | "receivingYards" |
  "receivingTds" | "rushingFirstDowns" | "receivingFirstDowns" | "fumbles" | "fumblesLost" |
  "soloTackles" | "assistTackles" | "tacklesForLoss" | "sacks" | "defensiveInterceptions" |
  "passesDefended" | "forcedFumbles" | "fieldGoalAttempts" | "fieldGoalsMade" | "fieldGoalLongest" |
  "extraPointAttempts" | "extraPointsMade" | "punts" | "puntYards" | "puntLongest" |
  "kickReturns" | "kickReturnYards" | "puntReturns" | "puntReturnYards">;

export type PlayerStatColumn = { label: string; value: (rows: readonly PlayerGameStats[]) => number | null; decimals?: number };

function sum(key: StatKey): PlayerStatColumn["value"] {
  return (rows) => sumObserved(rows.map((row) => row[key]));
}
function column(label: string, key: StatKey, decimals?: number): PlayerStatColumn {
  return { label, value: sum(key), decimals };
}
function longest(label: string, key: StatKey): PlayerStatColumn {
  return { label, value: (rows) => {
    const values = rows.map((row) => row[key]);
    return !values.length || values.some((value) => value == null) ? null : Math.max(...values as number[]);
  } };
}
function ratio(numerator: StatKey, denominator: StatKey, multiplier = 1): PlayerStatColumn["value"] {
  return (rows) => {
    const a = sum(numerator)(rows);
    const b = sum(denominator)(rows);
    return a == null || b == null || b === 0 ? null : a / b * multiplier;
  };
}

export function playerStatColumns(position: string | null): PlayerStatColumn[] {
  switch (position?.toUpperCase()) {
    case "QB": return [
      column("Comp", "completions"), column("Att", "attempts"), { label: "Comp %", value: ratio("completions", "attempts", 100), decimals: 1 },
      column("Pass yds", "passingYards"), column("Pass TD", "passingTds"), column("INT", "interceptions"),
      { label: "Yds/att", value: ratio("passingYards", "attempts"), decimals: 1 }, column("Sacks", "passingSacks"),
    ];
    case "RB": case "FB": return [
      column("Carries", "carries"), column("Rush yds", "rushingYards"), column("Rush TD", "rushingTds"),
      column("Targets", "targets"), column("Rec", "receptions"), column("Rec yds", "receivingYards"),
      column("Rush 1st", "rushingFirstDowns"), column("Rec 1st", "receivingFirstDowns"), column("Fumbles lost", "fumblesLost"),
    ];
    case "WR": case "TE": return [
      column("Targets", "targets"), column("Rec", "receptions"), column("Rec yds", "receivingYards"),
      column("Rec TD", "receivingTds"), column("Carries", "carries"), column("Rush yds", "rushingYards"),
      column("Rec 1st", "receivingFirstDowns"), column("Fumbles lost", "fumblesLost"),
    ];
    case "K": case "PK": return [
      column("FG att", "fieldGoalAttempts"), column("FG made", "fieldGoalsMade"),
      longest("FG long", "fieldGoalLongest"), column("XP att", "extraPointAttempts"), column("XP made", "extraPointsMade"),
    ];
    case "P": return [column("Punts", "punts"), column("Punt yds", "puntYards"), longest("Punt long", "puntLongest")];
    case "KR": case "PR": return [
      column("Kick returns", "kickReturns"), column("Kick return yds", "kickReturnYards"),
      column("Punt returns", "puntReturns"), column("Punt return yds", "puntReturnYards"),
    ];
    default: return [
      column("Solo tackles", "soloTackles"), column("Assists", "assistTackles"),
      column("TFL", "tacklesForLoss", 1), column("Sacks", "sacks", 1),
      column("INT", "defensiveInterceptions"), column("Passes defended", "passesDefended"),
      column("Forced fumbles", "forcedFumbles"),
    ];
  }
}
