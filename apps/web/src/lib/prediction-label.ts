import { americanOdds } from "./quick-pick";
import type { MessageKey } from "@/i18n/messages/en";

/** Optional translator; without it labels stay English (used by untranslated pages). */
export type LabelTranslator = (key: MessageKey, vars?: Record<string, string | number>) => string;

type TeamName = { name: string; shortName?: string | null };
type PredictionLike = { marketType: string; selection: string; line: number | null; game: { homeTeam: TeamName; awayTeam: TeamName }; player?: { name: string } | null };

const nick = (team: TeamName) => team.shortName || team.name.split(" ").at(-1) || team.name;
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Human pick label, e.g. "Bengals to win", "Bengals -6.5", "Over 44.5", "Josh Allen over 249.5". */
export function selectionLabel(p: PredictionLike, t?: LabelTranslator): string {
  const team = p.selection === "home" ? nick(p.game.homeTeam) : p.selection === "away" ? nick(p.game.awayTeam) : null;
  const side = (value: string) => (t && value === "over" ? t("pred.over") : t && value === "under" ? t("pred.under") : capital(value));
  const signed = p.line != null ? `${p.line > 0 ? "+" : ""}${p.line}` : "";
  if (p.marketType === "MONEYLINE") return t ? t("pred.toWin", { team: team ?? capital(p.selection) }) : `${team ?? capital(p.selection)} to win`;
  if (p.marketType === "SPREAD") return `${team ?? capital(p.selection)} ${signed}`.trim();
  if (p.marketType === "TOTAL") return `${side(p.selection)}${p.line != null ? ` ${p.line}` : ""}`;
  return `${p.player?.name ? `${p.player.name} ` : ""}${p.player ? p.selection : capital(p.selection)}${p.line != null ? ` ${p.line}` : ""}`;
}

/** Odds captured with the pick, shown in the American format used everywhere else on the site. */
export function pickOddsLabel(decimal: number | null, t?: LabelTranslator): string {
  if (decimal == null || decimal <= 1) return t ? t("pred.communityLine") : "Community line";
  return t ? t("pred.odds", { odds: americanOdds(decimal) }) : `Odds ${americanOdds(decimal)}`;
}
