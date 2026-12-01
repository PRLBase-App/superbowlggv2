import { describe, expect, it } from "vitest";
import { parseCsv, parseGamesCsv } from "./historical-games";

const csv = [
  "game_id,season,game_type,week,gameday,weekday,gametime,away_team,away_score,home_team,home_score,location,result,total,overtime,stadium",
  '2016_01_LA_SF,2016,REG,1,2016-09-12,Monday,22:20,LA,0,SF,28,Home,28,28,0,"Levi\'s Stadium, Santa Clara"',
  "2019_20_SD_OAK,2019,DIV,20,2020-01-12,Sunday,15:05,SD,24,OAK,27,Home,3,51,1,Coliseum",
  "2026_14_KC_LA,2026,REG,14,2026-12-10,Thursday,20:15,KC,NA,LA,NA,Home,NA,NA,NA,SoFi",
].join("\n");

describe("nflverse games.csv", () => {
  it("parses quoted fields with commas", () => {
    expect(parseCsv('a,"b, c",d\n1,2,3')).toEqual([["a", "b, c", "d"], ["1", "2", "3"]]);
  });

  it("maps relocated franchises and keeps unplayed games without scores", () => {
    const rows = parseGamesCsv(csv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ away: "LAR", home: "SF", awayScore: 0, homeScore: 28, overtime: false, gameType: "REG" });
    expect(rows[1]).toMatchObject({ away: "LAC", home: "LV", overtime: true, gameType: "DIV" });
    expect(rows[2]).toMatchObject({ away: "KC", home: "LAR", awayScore: null, homeScore: null });
  });
});
