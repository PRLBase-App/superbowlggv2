import { describe, expect, it } from "vitest";
import { alertLocale, alertMatches, effectiveAlertSettings, escapeTelegramHtml, formatAlert, scoreTypeOf, squaresDrawnMessage, squaresWinnerMessage, telegramWebhookSecret, type AlertPayload } from "./alerts";

const DAL = { id: "dal", name: "Dallas Cowboys", shortName: "Cowboys", abbreviation: "DAL", slug: "dallas-cowboys" };
const SEA = { id: "sea", name: "Seattle Seahawks", shortName: "Seahawks", abbreviation: "SEA", slug: "seattle-seahawks" };
const options = { spoilerFree: false, appUrl: "https://superbowl.gg" };

describe("alert plan limits", () => {
  it("keeps free accounts to their first team and kickoff/final", () => {
    expect(effectiveAlertSettings({ plus: false, types: ["KICKOFF", "SCORE", "FINAL"], teamIds: ["dal", "sea"], spoilerFree: true })).toEqual({ types: ["KICKOFF", "FINAL"], teamIds: ["dal"], spoilerFree: false });
  });

  it("gives SBGG+ everything, and spoiler-free drops revealing types", () => {
    expect(effectiveAlertSettings({ plus: true, types: ["SCORE", "FINAL", "RED_ZONE"], teamIds: ["dal", "sea"], spoilerFree: false }).types).toEqual(["SCORE", "FINAL", "RED_ZONE"]);
    expect(effectiveAlertSettings({ plus: true, types: ["SCORE", "FINAL", "INJURY", "CLINCH"], teamIds: ["dal"], spoilerFree: true }).types).toEqual(["FINAL", "INJURY"]);
  });

  it("matches on any shared type and team", () => {
    expect(alertMatches({ types: ["SCORE", "LEAD_CHANGE"], teamIds: ["dal", "sea"] }, { types: ["LEAD_CHANGE"], teamIds: ["sea"] })).toBe(true);
    expect(alertMatches({ types: ["SCORE"], teamIds: ["dal", "sea"] }, { types: ["FINAL"], teamIds: ["sea"] })).toBe(false);
    expect(alertMatches({ types: ["FINAL"], teamIds: ["dal"] }, { types: ["FINAL"], teamIds: ["sea"] })).toBe(false);
  });
});

describe("alert messages", () => {
  it("writes a go-ahead touchdown with the play, escaped", () => {
    const payload: AlertPayload = { kind: "score", gameId: "g1", home: SEA, away: DAL, homeScore: 21, awayScore: 24, scorer: "away", scoreType: "td", play: "Prescott pass to Lamb <12 yds> for a TD", quarter: 4, clock: "2:01", leadChange: true };
    const message = formatAlert(payload, "en", options);
    expect(message.text).toBe("🏈 <b>Cowboys touchdown</b>\nCowboys take the lead!\nDAL 24 – 21 SEA · Q4 2:01\n<i>Prescott pass to Lamb &lt;12 yds&gt; for a TD</i>");
    expect(message.url).toBe("https://superbowl.gg/games/g1");
    expect(formatAlert(payload, "de", options).text).toContain("Cowboys gehen in Führung!");
  });

  it("hides the result in spoiler-free mode", () => {
    const payload: AlertPayload = { kind: "final", gameId: "g1", home: SEA, away: DAL, homeScore: 21, awayScore: 24, overtime: false };
    expect(formatAlert(payload, "en", options).text).toBe("🏁 <b>Final:</b> DAL 24 – 21 SEA");
    const hidden = formatAlert(payload, "es", { ...options, spoilerFree: true }).text;
    expect(hidden).not.toMatch(/24|21/);
    expect(hidden).toContain("Cowboys en Seahawks");
  });

  it("links team news to the localized team pages and lists injuries", () => {
    const changes = Array.from({ length: 14 }, (_, index) => ({ player: `Player ${index}`, position: "WR", status: "OUT", bodyPart: "Knee" }));
    const message = formatAlert({ kind: "injury", team: DAL, week: 15, changes }, "pt", options);
    expect(message.url).toBe("https://superbowl.gg/pt/nfl/teams/dallas-cowboys");
    expect(message.text).toContain("• Player 0 (WR): <b>Fora</b> – Knee");
    expect(message.text).toContain("e mais 2");
    expect(formatAlert({ kind: "odds", team: DAL, before: 0.41, after: 0.72 }, "en", options)).toMatchObject({ text: "📊 <b>Cowboys playoff chances: 41% → 72%</b>", url: "https://superbowl.gg/nfl/playoffs/scenarios/dallas-cowboys" });
    expect(formatAlert({ kind: "clinch", team: DAL, clincher: "e" }, "fr", options).text).toContain("éliminés");
    expect(formatAlert({ kind: "kickoff", gameId: "g1", home: SEA, away: DAL, broadcast: "FOX", minutes: 15 }, "en", options).text).toBe("🏈 <b>Cowboys at Seahawks</b> kicks off in 15 minutes.\n📺 FOX");
  });
});

describe("helpers", () => {
  it("maps ESPN play types and languages", () => {
    expect(scoreTypeOf("Passing Touchdown")).toBe("td");
    expect(scoreTypeOf("Field Goal Good")).toBe("fg");
    expect(scoreTypeOf("Safety")).toBe("safety");
    expect(scoreTypeOf("Two-point Conversion")).toBe("other");
    expect(alertLocale("pt-BR")).toBe("pt");
    expect(alertLocale("it")).toBe("en");
    expect(escapeTelegramHtml("A & B <c>")).toBe("A &amp; B &lt;c&gt;");
  });

  it("derives a stable webhook secret Telegram accepts", async () => {
    const secret = await telegramWebhookSecret("123:abc");
    expect(secret).toMatch(/^[a-f0-9]{64}$/);
    expect(await telegramWebhookSecret("123:abc")).toBe(secret);
    expect(await telegramWebhookSecret("123:abd")).not.toBe(secret);
  });
});

describe("squares messages", () => {
  it("escapes names and adds the reverse winner when the pool uses it", () => {
    const message = squaresWinnerMessage("en", { pool: "Office <3", period: "HALF", score: "KC 10 – SF 3", winner: "Amy & Ben", reverse: null, url: "https://superbowl.gg/pools/abcd2345" });
    expect(message.text).toContain("Office &lt;3");
    expect(message.text).toContain("Amy &amp; Ben");
    expect(message.text.split("\n")).toHaveLength(4);
    expect(message.text).toContain("Reverse: <b>unclaimed square</b>");
    expect(message.url).toBe("https://superbowl.gg/pools/abcd2345");
    expect(squaresWinnerMessage("de", { pool: "Büro", period: "FINAL", score: "KC 24 – SF 21", winner: null, url: "u" }).text.split("\n")).toHaveLength(3);
    expect(squaresDrawnMessage("es", { pool: "Fiesta", url: "u" }).text).toContain("Fiesta");
  });
});

describe("spoiler-free final", () => {
  it("adds the worth-watching rating without the score", () => {
    const payload: AlertPayload = { kind: "final", gameId: "g1", home: DAL, away: SEA, homeScore: 27, awayScore: 24, overtime: true, watch: 5 };
    const text = formatAlert(payload, "de", { spoilerFree: true, appUrl: "https://superbowl.gg" }).text;
    expect(text).toContain("★★★★★ <b>Pflichtprogramm</b>");
    expect(text).not.toContain("27");
    expect(formatAlert({ ...payload, watch: null }, "en", { spoilerFree: true, appUrl: "https://superbowl.gg" }).text.split("\n")).toHaveLength(1);
    expect(formatAlert(payload, "en", { spoilerFree: false, appUrl: "https://superbowl.gg" }).text).toContain("27");
  });
});
