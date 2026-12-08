/**
 * Telegram alerts (@sbggbot): plan limits, message texts in every site language and a tiny Bot API client.
 * Shared by the web app (linking, bot commands) and the worker (detection and sending).
 */

import { watchabilityStars } from "./watchability";

export const ALERT_TYPES = ["KICKOFF", "SCORE", "LEAD_CHANGE", "CLOSE_GAME", "RED_ZONE", "FINAL", "INJURY", "CLINCH", "ODDS_MOVE"] as const;
export type AlertKind = (typeof ALERT_TYPES)[number];

/** Free accounts: one team, kickoff and final score. SBGG+: every team and every type. */
export const FREE_ALERT_TYPES: readonly AlertKind[] = ["KICKOFF", "FINAL"];
export const FREE_ALERT_TEAM_LIMIT = 1;
/** Spoiler-free mode (SBGG+) only lets through alerts that do not reveal how a game is going. */
export const SPOILER_SAFE_TYPES: readonly AlertKind[] = ["KICKOFF", "FINAL", "INJURY"];

export const ALERT_LOCALES = ["en", "es", "pt", "fr", "de"] as const;
export type AlertLocale = (typeof ALERT_LOCALES)[number];

export function alertLocale(value: unknown): AlertLocale {
  if (typeof value !== "string") return "en";
  const base = value.toLowerCase().split(/[-_]/)[0];
  return (ALERT_LOCALES as readonly string[]).includes(base ?? "") ? (base as AlertLocale) : "en";
}

export interface AlertSettingsInput {
  plus: boolean;
  types: readonly AlertKind[];
  /** Oldest first: a free account keeps its first team. */
  teamIds: readonly string[];
  spoilerFree: boolean;
}

/** What an account actually receives: its choices clipped to its plan. */
export function effectiveAlertSettings(input: AlertSettingsInput): { types: AlertKind[]; teamIds: string[]; spoilerFree: boolean } {
  const spoilerFree = input.plus && input.spoilerFree;
  let types = input.plus ? [...input.types] : input.types.filter((type) => FREE_ALERT_TYPES.includes(type));
  if (spoilerFree) types = types.filter((type) => SPOILER_SAFE_TYPES.includes(type));
  const teamIds = input.plus ? [...input.teamIds] : input.teamIds.slice(0, FREE_ALERT_TEAM_LIMIT);
  return { types, teamIds, spoilerFree };
}

/** Whether an alert event (its teams and types) reaches an account with these effective settings. */
export function alertMatches(event: { types: readonly string[]; teamIds: readonly string[] }, settings: { types: readonly string[]; teamIds: readonly string[] }): boolean {
  return event.types.some((type) => settings.types.includes(type)) && event.teamIds.some((team) => settings.teamIds.includes(team));
}

// ─── Payloads (stored language-neutral on AlertEvent.payload) ───

export interface AlertTeamRef { id: string; name: string; shortName: string; abbreviation: string; slug: string }
export type AlertPayload =
  | { kind: "kickoff"; gameId: string; home: AlertTeamRef; away: AlertTeamRef; broadcast: string | null; minutes: number }
  | { kind: "score"; gameId: string; home: AlertTeamRef; away: AlertTeamRef; homeScore: number; awayScore: number; scorer: "home" | "away"; scoreType: "td" | "fg" | "safety" | "other"; play: string | null; quarter: number | null; clock: string | null; leadChange: boolean }
  | { kind: "close"; gameId: string; home: AlertTeamRef; away: AlertTeamRef; homeScore: number; awayScore: number; quarter: number; clock: string | null }
  | { kind: "redzone"; gameId: string; home: AlertTeamRef; away: AlertTeamRef; homeScore: number; awayScore: number; offense: "home" | "away"; situation: string | null }
  | { kind: "final"; gameId: string; home: AlertTeamRef; away: AlertTeamRef; homeScore: number; awayScore: number; overtime: boolean; watch?: number | null }
  | { kind: "injury"; team: AlertTeamRef; week: number; changes: Array<{ player: string; position: string | null; status: string; bodyPart: string | null }> }
  | { kind: "clinch"; team: AlertTeamRef; clincher: "x" | "y" | "z" | "*" | "e" }
  | { kind: "odds"; team: AlertTeamRef; before: number; after: number };

/** ESPN play type → score kind ("Passing Touchdown", "Field Goal Good", "Safety", …). */
export function scoreTypeOf(playType: string | null | undefined): "td" | "fg" | "safety" | "other" {
  const value = (playType ?? "").toLowerCase();
  if (value.includes("touchdown")) return "td";
  if (value.includes("field goal")) return "fg";
  if (value.includes("safety")) return "safety";
  return "other";
}

// ─── Texts ───

type Texts = {
  kickoff: string; tv: string; score: Record<"td" | "fg" | "safety" | "other", string>; lead: string; close: string; redzone: string;
  final: string; finalOt: string; finalHidden: string; watch: readonly [string, string, string, string, string]; injury: string; more: string;
  status: Record<string, string>; clinch: Record<"x" | "y" | "z" | "*" | "e", string>; odds: string;
  buttonGame: string; buttonTeam: string; buttonScenarios: string; quarter: (q: number) => string;
  bot: { linked: string; linkedNoTeams: string; welcome: string; stopped: string; resumed: string; notLinked: string; expired: string; status: string; statusPaused: string; help: string; settings: string; types: Record<AlertKind, string> };
};

const TEXTS: Record<AlertLocale, Texts> = {
  en: {
    kickoff: "🏈 <b>{away} at {home}</b> kicks off in {minutes} minutes.",
    tv: "📺 {tv}",
    score: { td: "🏈 <b>{team} touchdown</b>", fg: "🎯 <b>{team} field goal</b>", safety: "🛡️ <b>{team} safety</b>", other: "🏈 <b>{team} score</b>" },
    lead: "{team} take the lead!",
    close: "⏱️ <b>Close game:</b> {score}, {time}",
    redzone: "🚨 <b>{team} in the red zone</b>",
    final: "🏁 <b>Final:</b> {score}",
    finalOt: "🏁 <b>Final (OT):</b> {score}",
    finalHidden: "🏁 <b>{away} at {home} is over.</b> The result stays hidden until you open the game.",
    watch: ["Skippable", "Watchable", "Worth watching", "Great game", "Must watch"],
    injury: "🩹 <b>{team} injury report</b> · week {week}",
    more: "… and {count} more",
    status: { OUT: "Out", DOUBTFUL: "Doubtful", QUESTIONABLE: "Questionable" },
    clinch: { x: "✅ <b>{team} clinched a playoff berth!</b>", y: "🏆 <b>{team} clinched the division!</b>", z: "🔥 <b>{team} clinched a first-round bye!</b>", "*": "👑 <b>{team} clinched home-field advantage!</b>", e: "❌ <b>{team} have been eliminated from playoff contention.</b>" },
    odds: "📊 <b>{team} playoff chances: {before} → {after}</b>",
    buttonGame: "Open game", buttonTeam: "Team page", buttonScenarios: "What they need",
    quarter: (q) => (q > 4 ? "OT" : `Q${q}`),
    bot: {
      linked: "✅ Connected to your superbowl.gg account. Alerts for: {teams}.",
      linkedNoTeams: "✅ Connected to your superbowl.gg account. Now pick your teams in the alert settings.",
      welcome: "👋 This is the superbowl.gg alert bot. Connect it in your account to get alerts for your teams.",
      stopped: "⏸️ Alerts paused. Send /start to turn them back on.",
      resumed: "▶️ Alerts are on again.",
      notLinked: "This chat is not connected to a superbowl.gg account yet.",
      expired: "This link has expired or was already used. Create a new one in the alert settings.",
      status: "🔔 Alerts on for: {teams}\nTypes: {types}",
      statusPaused: "⏸️ Alerts are paused. Send /start to turn them back on.",
      help: "/status – your teams and alert types\n/stop – pause all alerts\n/start – turn alerts back on",
      settings: "Alert settings",
      types: { KICKOFF: "kickoff", SCORE: "scores", LEAD_CHANGE: "lead changes", CLOSE_GAME: "close 4th quarter", RED_ZONE: "red zone", FINAL: "final score", INJURY: "injury report", CLINCH: "clinch & elimination", ODDS_MOVE: "playoff odds swings" },
    },
  },
  es: {
    kickoff: "🏈 <b>{away} en {home}</b> empieza en {minutes} minutos.",
    tv: "📺 {tv}",
    score: { td: "🏈 <b>Touchdown de {team}</b>", fg: "🎯 <b>Gol de campo de {team}</b>", safety: "🛡️ <b>Safety de {team}</b>", other: "🏈 <b>Anotación de {team}</b>" },
    lead: "¡{team} toman la ventaja!",
    close: "⏱️ <b>Partido cerrado:</b> {score}, {time}",
    redzone: "🚨 <b>{team} en la zona roja</b>",
    final: "🏁 <b>Final:</b> {score}",
    finalOt: "🏁 <b>Final (TE):</b> {score}",
    finalHidden: "🏁 <b>{away} en {home} terminó.</b> El resultado queda oculto hasta que abras el partido.",
    watch: ["Prescindible", "Se deja ver", "Vale la pena", "Gran partido", "Imperdible"],
    injury: "🩹 <b>Reporte de lesiones de {team}</b> · semana {week}",
    more: "… y {count} más",
    status: { OUT: "Fuera", DOUBTFUL: "Dudoso", QUESTIONABLE: "En duda" },
    clinch: { x: "✅ <b>¡{team} aseguran su lugar en playoffs!</b>", y: "🏆 <b>¡{team} ganan la división!</b>", z: "🔥 <b>¡{team} aseguran el descanso de primera ronda!</b>", "*": "👑 <b>¡{team} aseguran la ventaja de local!</b>", e: "❌ <b>{team} quedan eliminados de los playoffs.</b>" },
    odds: "📊 <b>Probabilidad de playoffs de {team}: {before} → {after}</b>",
    buttonGame: "Ver partido", buttonTeam: "Página del equipo", buttonScenarios: "Qué necesitan",
    quarter: (q) => (q > 4 ? "TE" : `${q}C`),
    bot: {
      linked: "✅ Conectado a tu cuenta de superbowl.gg. Alertas para: {teams}.",
      linkedNoTeams: "✅ Conectado a tu cuenta de superbowl.gg. Ahora elige tus equipos en los ajustes de alertas.",
      welcome: "👋 Este es el bot de alertas de superbowl.gg. Conéctalo en tu cuenta para recibir alertas de tus equipos.",
      stopped: "⏸️ Alertas en pausa. Envía /start para activarlas de nuevo.",
      resumed: "▶️ Las alertas vuelven a estar activas.",
      notLinked: "Este chat todavía no está conectado a una cuenta de superbowl.gg.",
      expired: "Este enlace caducó o ya se usó. Crea uno nuevo en los ajustes de alertas.",
      status: "🔔 Alertas activas para: {teams}\nTipos: {types}",
      statusPaused: "⏸️ Las alertas están en pausa. Envía /start para activarlas.",
      help: "/status – tus equipos y tipos de alerta\n/stop – pausar todas las alertas\n/start – activar las alertas",
      settings: "Ajustes de alertas",
      types: { KICKOFF: "inicio", SCORE: "anotaciones", LEAD_CHANGE: "cambios de ventaja", CLOSE_GAME: "4.º cuarto cerrado", RED_ZONE: "zona roja", FINAL: "resultado final", INJURY: "lesiones", CLINCH: "clasificación y eliminación", ODDS_MOVE: "cambios en probabilidades de playoffs" },
    },
  },
  pt: {
    kickoff: "🏈 <b>{away} x {home}</b> começa em {minutes} minutos.",
    tv: "📺 {tv}",
    score: { td: "🏈 <b>Touchdown dos {team}</b>", fg: "🎯 <b>Field goal dos {team}</b>", safety: "🛡️ <b>Safety dos {team}</b>", other: "🏈 <b>Pontos dos {team}</b>" },
    lead: "{team} assumem a liderança!",
    close: "⏱️ <b>Jogo apertado:</b> {score}, {time}",
    redzone: "🚨 <b>{team} na red zone</b>",
    final: "🏁 <b>Final:</b> {score}",
    finalOt: "🏁 <b>Final (prorrogação):</b> {score}",
    finalHidden: "🏁 <b>{away} x {home} terminou.</b> O resultado fica oculto até você abrir o jogo.",
    watch: ["Dá para pular", "Dá para assistir", "Vale a pena", "Grande jogo", "Imperdível"],
    injury: "🩹 <b>Relatório de lesões dos {team}</b> · semana {week}",
    more: "… e mais {count}",
    status: { OUT: "Fora", DOUBTFUL: "Duvidoso", QUESTIONABLE: "Questionável" },
    clinch: { x: "✅ <b>{team} garantem vaga nos playoffs!</b>", y: "🏆 <b>{team} conquistam a divisão!</b>", z: "🔥 <b>{team} garantem folga na primeira rodada!</b>", "*": "👑 <b>{team} garantem o mando de campo!</b>", e: "❌ <b>{team} estão eliminados dos playoffs.</b>" },
    odds: "📊 <b>Chances de playoffs dos {team}: {before} → {after}</b>",
    buttonGame: "Abrir jogo", buttonTeam: "Página do time", buttonScenarios: "O que precisam",
    quarter: (q) => (q > 4 ? "Prorr." : `${q}º Q`),
    bot: {
      linked: "✅ Conectado à sua conta do superbowl.gg. Alertas para: {teams}.",
      linkedNoTeams: "✅ Conectado à sua conta do superbowl.gg. Agora escolha seus times nas configurações de alertas.",
      welcome: "👋 Este é o bot de alertas do superbowl.gg. Conecte-o na sua conta para receber alertas dos seus times.",
      stopped: "⏸️ Alertas pausados. Envie /start para ativá-los de novo.",
      resumed: "▶️ Os alertas estão ativos de novo.",
      notLinked: "Este chat ainda não está conectado a uma conta do superbowl.gg.",
      expired: "Este link expirou ou já foi usado. Crie um novo nas configurações de alertas.",
      status: "🔔 Alertas ativos para: {teams}\nTipos: {types}",
      statusPaused: "⏸️ Os alertas estão pausados. Envie /start para ativá-los.",
      help: "/status – seus times e tipos de alerta\n/stop – pausar todos os alertas\n/start – ativar os alertas",
      settings: "Configurações de alertas",
      types: { KICKOFF: "início", SCORE: "pontos", LEAD_CHANGE: "viradas", CLOSE_GAME: "4º quarto apertado", RED_ZONE: "red zone", FINAL: "placar final", INJURY: "lesões", CLINCH: "classificação e eliminação", ODDS_MOVE: "mudanças nas chances de playoffs" },
    },
  },
  fr: {
    kickoff: "🏈 <b>{away} chez {home}</b> commence dans {minutes} minutes.",
    tv: "📺 {tv}",
    score: { td: "🏈 <b>Touchdown des {team}</b>", fg: "🎯 <b>Field goal des {team}</b>", safety: "🛡️ <b>Safety des {team}</b>", other: "🏈 <b>Points des {team}</b>" },
    lead: "Les {team} prennent les devants !",
    close: "⏱️ <b>Match serré :</b> {score}, {time}",
    redzone: "🚨 <b>{team} dans la red zone</b>",
    final: "🏁 <b>Final :</b> {score}",
    finalOt: "🏁 <b>Final (prol.) :</b> {score}",
    finalHidden: "🏁 <b>{away} chez {home} est terminé.</b> Le résultat reste masqué jusqu'à ce que vous ouvriez le match.",
    watch: ["Dispensable", "Regardable", "Vaut le coup", "Super match", "À ne pas manquer"],
    injury: "🩹 <b>Rapport des blessures des {team}</b> · semaine {week}",
    more: "… et {count} de plus",
    status: { OUT: "Forfait", DOUBTFUL: "Douteux", QUESTIONABLE: "Incertain" },
    clinch: { x: "✅ <b>Les {team} sont qualifiés pour les playoffs !</b>", y: "🏆 <b>Les {team} remportent la division !</b>", z: "🔥 <b>Les {team} sont exemptés du premier tour !</b>", "*": "👑 <b>Les {team} s'assurent l'avantage du terrain !</b>", e: "❌ <b>Les {team} sont éliminés de la course aux playoffs.</b>" },
    odds: "📊 <b>Chances de playoffs des {team} : {before} → {after}</b>",
    buttonGame: "Voir le match", buttonTeam: "Page de l'équipe", buttonScenarios: "Ce qu'il leur faut",
    quarter: (q) => (q > 4 ? "Prol." : `Q${q}`),
    bot: {
      linked: "✅ Connecté à votre compte superbowl.gg. Alertes pour : {teams}.",
      linkedNoTeams: "✅ Connecté à votre compte superbowl.gg. Choisissez maintenant vos équipes dans les réglages des alertes.",
      welcome: "👋 Voici le bot d'alertes de superbowl.gg. Connectez-le à votre compte pour recevoir les alertes de vos équipes.",
      stopped: "⏸️ Alertes en pause. Envoyez /start pour les réactiver.",
      resumed: "▶️ Les alertes sont réactivées.",
      notLinked: "Ce chat n'est pas encore connecté à un compte superbowl.gg.",
      expired: "Ce lien a expiré ou a déjà servi. Créez-en un nouveau dans les réglages des alertes.",
      status: "🔔 Alertes actives pour : {teams}\nTypes : {types}",
      statusPaused: "⏸️ Les alertes sont en pause. Envoyez /start pour les réactiver.",
      help: "/status – vos équipes et types d'alertes\n/stop – mettre toutes les alertes en pause\n/start – réactiver les alertes",
      settings: "Réglages des alertes",
      types: { KICKOFF: "coup d'envoi", SCORE: "points", LEAD_CHANGE: "changements de leader", CLOSE_GAME: "4e quart-temps serré", RED_ZONE: "red zone", FINAL: "score final", INJURY: "blessures", CLINCH: "qualification et élimination", ODDS_MOVE: "variations des chances de playoffs" },
    },
  },
  de: {
    kickoff: "🏈 <b>{away} bei {home}</b> beginnt in {minutes} Minuten.",
    tv: "📺 {tv}",
    score: { td: "🏈 <b>Touchdown {team}</b>", fg: "🎯 <b>Field Goal {team}</b>", safety: "🛡️ <b>Safety {team}</b>", other: "🏈 <b>Punkte {team}</b>" },
    lead: "{team} gehen in Führung!",
    close: "⏱️ <b>Knappes Spiel:</b> {score}, {time}",
    redzone: "🚨 <b>{team} in der Red Zone</b>",
    final: "🏁 <b>Endstand:</b> {score}",
    finalOt: "🏁 <b>Endstand (OT):</b> {score}",
    finalHidden: "🏁 <b>{away} bei {home} ist vorbei.</b> Das Ergebnis bleibt verdeckt, bis du das Spiel öffnest.",
    watch: ["Verzichtbar", "Ganz okay", "Sehenswert", "Starkes Spiel", "Pflichtprogramm"],
    injury: "🩹 <b>Verletzungsreport {team}</b> · Woche {week}",
    more: "… und {count} weitere",
    status: { OUT: "Fällt aus", DOUBTFUL: "Fraglich", QUESTIONABLE: "Unsicher" },
    clinch: { x: "✅ <b>{team} stehen in den Playoffs!</b>", y: "🏆 <b>{team} gewinnen die Division!</b>", z: "🔥 <b>{team} sichern sich das Freilos in Runde 1!</b>", "*": "👑 <b>{team} sichern sich den Heimvorteil!</b>", e: "❌ <b>{team} sind aus dem Playoff-Rennen ausgeschieden.</b>" },
    odds: "📊 <b>Playoff-Chance {team}: {before} → {after}</b>",
    buttonGame: "Zum Spiel", buttonTeam: "Teamseite", buttonScenarios: "Was sie brauchen",
    quarter: (q) => (q > 4 ? "OT" : `Q${q}`),
    bot: {
      linked: "✅ Mit deinem superbowl.gg-Konto verbunden. Alerts für: {teams}.",
      linkedNoTeams: "✅ Mit deinem superbowl.gg-Konto verbunden. Wähle jetzt deine Teams in den Alert-Einstellungen.",
      welcome: "👋 Das ist der Alert-Bot von superbowl.gg. Verbinde ihn in deinem Konto, um Alerts für deine Teams zu bekommen.",
      stopped: "⏸️ Alerts pausiert. Sende /start, um sie wieder einzuschalten.",
      resumed: "▶️ Alerts sind wieder an.",
      notLinked: "Dieser Chat ist noch mit keinem superbowl.gg-Konto verbunden.",
      expired: "Dieser Link ist abgelaufen oder wurde schon benutzt. Erstelle einen neuen in den Alert-Einstellungen.",
      status: "🔔 Alerts an für: {teams}\nArten: {types}",
      statusPaused: "⏸️ Alerts sind pausiert. Sende /start, um sie einzuschalten.",
      help: "/status – deine Teams und Alert-Arten\n/stop – alle Alerts pausieren\n/start – Alerts wieder einschalten",
      settings: "Alert-Einstellungen",
      types: { KICKOFF: "Kickoff", SCORE: "Punkte", LEAD_CHANGE: "Führungswechsel", CLOSE_GAME: "knappes 4. Viertel", RED_ZONE: "Red Zone", FINAL: "Endstand", INJURY: "Verletzungen", CLINCH: "Playoff-Einzug und Aus", ODDS_MOVE: "Sprünge der Playoff-Chance" },
    },
  },
};

export function botTexts(locale: AlertLocale) {
  return TEXTS[locale].bot;
}

/** Telegram HTML needs only &, < and > escaped. */
export function escapeTelegramHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** Team-page paths that exist in every language (mirrors the web app's localized routes). */
function localizedPath(path: string, locale: AlertLocale): string {
  return locale === "en" ? path : `/${locale}${path}`;
}

export interface FormattedAlert { text: string; url: string; button: string }

/** The message for one subscriber. `appUrl` is the site origin. */
export function formatAlert(payload: AlertPayload, locale: AlertLocale, options: { spoilerFree: boolean; appUrl: string }): FormattedAlert {
  const t = TEXTS[locale];
  const esc = escapeTelegramHtml;
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const scoreLine = (p: { home: AlertTeamRef; away: AlertTeamRef; homeScore: number; awayScore: number }) => `${esc(p.away.abbreviation)} ${p.awayScore} – ${p.homeScore} ${esc(p.home.abbreviation)}`;
  const game = (gameId: string) => ({ url: `${options.appUrl}/games/${gameId}`, button: t.buttonGame });
  switch (payload.kind) {
    case "kickoff": {
      const lines = [fill(t.kickoff, { away: esc(payload.away.shortName), home: esc(payload.home.shortName), minutes: payload.minutes })];
      if (payload.broadcast) lines.push(fill(t.tv, { tv: esc(payload.broadcast) }));
      return { text: lines.join("\n"), ...game(payload.gameId) };
    }
    case "score": {
      const team = payload.scorer === "home" ? payload.home : payload.away;
      const lines = [fill(t.score[payload.scoreType], { team: esc(team.shortName) })];
      if (payload.leadChange) lines.push(fill(t.lead, { team: esc(team.shortName) }));
      const when = payload.quarter ? ` · ${t.quarter(payload.quarter)}${payload.clock ? ` ${esc(payload.clock)}` : ""}` : "";
      lines.push(`${scoreLine(payload)}${when}`);
      if (payload.play) lines.push(`<i>${esc(payload.play.slice(0, 300))}</i>`);
      return { text: lines.join("\n"), ...game(payload.gameId) };
    }
    case "close": {
      const time = `${t.quarter(payload.quarter)}${payload.clock ? ` ${esc(payload.clock)}` : ""}`;
      return { text: fill(t.close, { score: scoreLine(payload), time }), ...game(payload.gameId) };
    }
    case "redzone": {
      const team = payload.offense === "home" ? payload.home : payload.away;
      const lines = [fill(t.redzone, { team: esc(team.shortName) })];
      lines.push(`${scoreLine(payload)}${payload.situation ? ` · ${esc(payload.situation)}` : ""}`);
      return { text: lines.join("\n"), ...game(payload.gameId) };
    }
    case "final": {
      if (options.spoilerFree) {
        const lines = [fill(t.finalHidden, { away: esc(payload.away.shortName), home: esc(payload.home.shortName) })];
        if (payload.watch) lines.push(`${watchabilityStars(payload.watch)} <b>${t.watch[Math.max(1, Math.min(5, Math.round(payload.watch))) - 1]}</b>`);
        return { text: lines.join("\n"), ...game(payload.gameId) };
      }
      return { text: fill(payload.overtime ? t.finalOt : t.final, { score: scoreLine(payload) }), ...game(payload.gameId) };
    }
    case "injury": {
      const lines = [fill(t.injury, { team: esc(payload.team.shortName), week: payload.week })];
      const shown = payload.changes.slice(0, 12);
      for (const change of shown) {
        const status = t.status[change.status] ?? change.status;
        lines.push(`• ${esc(change.player)}${change.position ? ` (${esc(change.position)})` : ""}: <b>${esc(status)}</b>${change.bodyPart ? ` – ${esc(change.bodyPart)}` : ""}`);
      }
      if (payload.changes.length > shown.length) lines.push(fill(t.more, { count: payload.changes.length - shown.length }));
      return { text: lines.join("\n"), url: `${options.appUrl}${localizedPath(`/nfl/teams/${payload.team.slug}`, locale)}`, button: t.buttonTeam };
    }
    case "clinch":
      return { text: fill(t.clinch[payload.clincher], { team: esc(payload.team.shortName) }), url: `${options.appUrl}${localizedPath(`/nfl/teams/${payload.team.slug}`, locale)}`, button: t.buttonTeam };
    case "odds":
      return {
        text: fill(t.odds, { team: esc(payload.team.shortName), before: percent(payload.before), after: percent(payload.after) }),
        url: `${options.appUrl}${localizedPath(`/nfl/playoffs/scenarios/${payload.team.slug}`, locale)}`,
        button: t.buttonScenarios,
      };
  }
}

/** Human list of alert types for /status. */
export function describeAlertTypes(types: readonly AlertKind[], locale: AlertLocale): string {
  const names = TEXTS[locale].bot.types;
  return types.map((type) => names[type]).join(", ");
}

// ─── Pool reminders ───

const POOL_REMINDER: Record<AlertLocale, { text: string; button: string }> = {
  en: { text: "⏰ <b>Your bracket in {pool} is not finished.</b> Picks lock in {hours} hours at the first Wild Card kickoff.", button: "Finish my bracket" },
  es: { text: "⏰ <b>Tu bracket en {pool} no está completo.</b> Las predicciones se cierran en {hours} horas, con el primer partido de Wild Card.", button: "Completar mi bracket" },
  pt: { text: "⏰ <b>Seu bracket em {pool} não está completo.</b> Os palpites fecham em {hours} horas, no primeiro jogo do Wild Card.", button: "Completar meu bracket" },
  fr: { text: "⏰ <b>Votre bracket dans {pool} n'est pas terminé.</b> Les pronostics ferment dans {hours} heures, au premier match du Wild Card.", button: "Terminer mon bracket" },
  de: { text: "⏰ <b>Dein Bracket in {pool} ist noch nicht fertig.</b> Die Tipps schließen in {hours} Stunden mit dem ersten Wild-Card-Kickoff.", button: "Bracket fertig machen" },
};

export function poolReminderMessage(locale: AlertLocale, input: { pool: string; hours: number; url: string }): FormattedAlert {
  const copy = POOL_REMINDER[locale];
  return { text: fill(copy.text, { pool: escapeTelegramHtml(input.pool), hours: input.hours }), url: input.url, button: copy.button };
}

const SQUARES_TEXT: Record<AlertLocale, { drawn: string; winner: string; reverse: string; nobody: string; button: string; periods: Record<"Q1" | "HALF" | "Q3" | "FINAL", string> }> = {
  en: { drawn: "🎲 <b>The numbers are in for {pool}.</b> Your squares now have their digits. Good luck!", winner: "🏈 <b>{pool} · {period}</b>\n{score}\nWinner: <b>{name}</b>", reverse: "Reverse: <b>{name}</b>", nobody: "unclaimed square", button: "Open the board", periods: { Q1: "End of Q1", HALF: "Halftime", Q3: "End of Q3", FINAL: "Final" } },
  es: { drawn: "🎲 <b>Ya hay números en {pool}.</b> Tus casillas ya tienen sus dígitos. ¡Suerte!", winner: "🏈 <b>{pool} · {period}</b>\n{score}\nGana: <b>{name}</b>", reverse: "Inverso: <b>{name}</b>", nobody: "casilla libre", button: "Abrir el tablero", periods: { Q1: "Fin del 1.er cuarto", HALF: "Medio tiempo", Q3: "Fin del 3.er cuarto", FINAL: "Final" } },
  pt: { drawn: "🎲 <b>Os números de {pool} saíram.</b> Seus quadrados já têm os dígitos. Boa sorte!", winner: "🏈 <b>{pool} · {period}</b>\n{score}\nVencedor: <b>{name}</b>", reverse: "Inverso: <b>{name}</b>", nobody: "quadrado livre", button: "Abrir o tabuleiro", periods: { Q1: "Fim do 1º quarto", HALF: "Intervalo", Q3: "Fim do 3º quarto", FINAL: "Final" } },
  fr: { drawn: "🎲 <b>Les numéros de {pool} sont tirés.</b> Vos cases ont maintenant leurs chiffres. Bonne chance !", winner: "🏈 <b>{pool} · {period}</b>\n{score}\nGagnant : <b>{name}</b>", reverse: "Inversé : <b>{name}</b>", nobody: "case libre", button: "Ouvrir la grille", periods: { Q1: "Fin du 1er quart", HALF: "Mi-temps", Q3: "Fin du 3e quart", FINAL: "Final" } },
  de: { drawn: "🎲 <b>Die Zahlen für {pool} sind gezogen.</b> Deine Kästchen haben jetzt ihre Ziffern. Viel Glück!", winner: "🏈 <b>{pool} · {period}</b>\n{score}\nGewinner: <b>{name}</b>", reverse: "Umgekehrt: <b>{name}</b>", nobody: "freies Kästchen", button: "Board öffnen", periods: { Q1: "Ende Q1", HALF: "Halbzeit", Q3: "Ende Q3", FINAL: "Endstand" } },
};

export function squaresDrawnMessage(locale: AlertLocale, input: { pool: string; url: string }): FormattedAlert {
  const copy = SQUARES_TEXT[locale];
  return { text: fill(copy.drawn, { pool: escapeTelegramHtml(input.pool) }), url: input.url, button: copy.button };
}

/** Quarter winner of a squares pool. `score` is plain text like "Chiefs 10 – 49ers 3"; names are escaped here. */
export function squaresWinnerMessage(locale: AlertLocale, input: { pool: string; period: "Q1" | "HALF" | "Q3" | "FINAL"; score: string; winner: string | null; reverse?: string | null; url: string }): FormattedAlert {
  const copy = SQUARES_TEXT[locale];
  const name = (value: string | null) => escapeTelegramHtml(value ?? copy.nobody);
  let text = fill(copy.winner, { pool: escapeTelegramHtml(input.pool), period: copy.periods[input.period], score: escapeTelegramHtml(input.score), name: name(input.winner) });
  if (input.reverse !== undefined) text += `\n${fill(copy.reverse, { name: name(input.reverse) })}`;
  return { text, url: input.url, button: copy.button };
}

// ─── Bot API ───

export interface TelegramResult<T = unknown> { ok: boolean; result?: T; error_code?: number; description?: string; parameters?: { retry_after?: number } }

export async function telegramCall<T = unknown>(token: string, method: string, body: Record<string, unknown>, timeoutMs = 10_000): Promise<TelegramResult<T>> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return (await response.json().catch(() => ({ ok: false, error_code: response.status, description: `HTTP ${response.status}` }))) as TelegramResult<T>;
  } catch (error) {
    return { ok: false, error_code: 0, description: error instanceof Error ? error.message : String(error) };
  }
}

/** sendMessage with a single link button. */
export function telegramMessage(chatId: string, text: string, link?: { url: string; label: string }): Record<string, unknown> {
  return {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(link ? { reply_markup: { inline_keyboard: [[{ text: link.label, url: link.url }]] } } : {}),
  };
}

/** Errors after which a chat cannot receive messages (blocked bot, deleted account, unknown chat). */
export function isUnreachableChat(result: TelegramResult): boolean {
  return result.error_code === 403 || (result.error_code === 400 && /chat not found|user is deactivated/i.test(result.description ?? ""));
}

/**
 * Secret for the X-Telegram-Bot-Api-Secret-Token header, derived from the bot token so no extra setting is needed.
 * Web Crypto keeps this module usable outside Node.
 */
export async function telegramWebhookSecret(botToken: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(botToken), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode("sbgg-telegram-webhook"));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
