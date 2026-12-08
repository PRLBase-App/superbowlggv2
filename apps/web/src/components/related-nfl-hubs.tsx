import Link from "@/components/link";
import { ArrowRight } from "lucide-react";
import type { MessageKey } from "@/i18n/messages";
import { getI18n } from "@/i18n/server";

export type NflHubContext =
  | "standings"
  | "scores"
  | "schedule"
  | "tv-schedule"
  | "team"
  | "roster"
  | "matchup"
  | "stats"
  | "playoffs"
  | "odds"
  | "injuries"
  | "power-rankings"
  | "super-bowl"
  | "blog";

interface HubLink {
  href: string;
  label: string;
  hint: string;
}

const HUB_CATALOG: Record<string, HubLink> = {
  scores: {
    href: "/nfl/scores",
    label: "NFL Live Scores Today",
    hint: "Live scores, final results & next kickoffs",
  },
  tvSchedule: {
    href: "/nfl/tv-schedule",
    label: "NFL Games Today TV Schedule",
    hint: "CBS, FOX, NBC, ESPN & Prime Video channels",
  },
  schedule: {
    href: "/nfl/schedule",
    label: "2026 NFL Weekly Schedule",
    hint: "Sunday, Monday & Thursday kickoff times (ET)",
  },
  standings: {
    href: "/nfl/standings",
    label: "2026 NFL Standings & Playoff Odds",
    hint: "AFC & NFC division tables and live odds",
  },
  playoffs: {
    href: "/nfl/playoffs",
    label: "2026 NFL Playoff Picture",
    hint: "Projected seeds 1–7, wildcard race & tiebreakers",
  },
  teams: {
    href: "/nfl/teams",
    label: "All 32 NFL Teams, Rosters & Schedules",
    hint: "Records, depth charts, players & next games",
  },
  stats: {
    href: "/nfl/stats",
    label: "2026 NFL Stat Leaders",
    hint: "Passing, rushing, receiving & fantasy leaders",
  },
  odds: {
    href: "/nfl/odds",
    label: "NFL Odds & Spreads This Week",
    hint: "Moneylines, point spreads, totals & markets",
  },
  injuries: {
    href: "/nfl/injuries",
    label: "NFL Injury Report Today",
    hint: "Out, Doubtful & Questionable player statuses",
  },
  powerRankings: {
    href: "/nfl/power-rankings",
    label: "NFL Power Rankings",
    hint: "All 32 teams ranked by record & point differential",
  },
  matchups: {
    href: "/nfl/matchups",
    label: "NFL Head-to-Head Rivalries",
    hint: "All-time series records & next meetings",
  },
  oddsCalculator: {
    href: "/nfl/odds-calculator",
    label: "NFL Odds & Vig Calculator",
    hint: "Convert American odds & prediction market cents",
  },
  superBowl: {
    href: "/super-bowl",
    label: "Super Bowl LXI 2027 Guide",
    hint: "Date, SoFi Stadium, odds, history & records",
  },
  superBowlOdds: {
    href: "/super-bowl/odds",
    label: "Super Bowl LXI Championship Odds",
    hint: "Live 2027 futures & market probabilities",
  },
  squares: {
    href: "/super-bowl/squares",
    label: "Free Super Bowl Squares Generator",
    hint: "Printable 10×10 grid with 0–9 randomizer",
  },
  propBets: {
    href: "/super-bowl/prop-bets",
    label: "Free Super Bowl Prop Bet Sheet",
    hint: "20 printable watch-party prop questions",
  },
  widgets: {
    href: "/widgets",
    label: "Embeddable Live NFL Widgets",
    hint: "Free live scoreboard, standings & odds iframes",
  },
  predict: {
    href: "/predict",
    label: "Free Weekly NFL Pick'em",
    hint: "One-tap picks, community consensus & leaderboard",
  },
  guideScheduleFormula: {
    href: "/blog/afc-nfc-schedule-formula-explained",
    label: "AFC vs NFC Schedule Formula Guide",
    hint: "How the 17-game NFL rotation works",
  },
  guideInjuryReport: {
    href: "/blog/nfl-injury-report-practice-game-status-explained",
    label: "NFL Injury Report Designations Guide",
    hint: "DNP, Limited, Questionable & Doubtful rules",
  },
  predictor: {
    href: "/nfl/playoff-predictor",
    label: "NFL Playoff Predictor",
    hint: "Pick every game, see seeds 1–7",
  },
  eliminated: {
    href: "/nfl/playoffs/eliminated",
    label: "Clinched & Eliminated Tracker",
    hint: "Who is in, who is out, who is alive",
  },
  draftOrder: {
    href: "/nfl/draft-order",
    label: "NFL Draft Order",
    hint: "Projected first round & tiebreaks",
  },
  guidePlayoffs: {
    href: "/blog/nfl-playoff-picture-how-wild-card-clinching-magic-numbers-work",
    label: "NFL Playoff Clinching & Seeds Guide",
    hint: "Wild card tiebreakers & magic numbers",
  },
};

const CONTEXT_KEYS: Record<NflHubContext, Array<keyof typeof HUB_CATALOG>> = {
  standings: ["playoffs", "predictor", "eliminated", "scores", "tvSchedule", "teams", "powerRankings", "superBowlOdds", "widgets", "predict"],
  scores: ["tvSchedule", "schedule", "standings", "odds", "injuries", "playoffs", "widgets", "predict"],
  "tv-schedule": ["scores", "schedule", "odds", "standings", "injuries", "teams", "predict", "guideScheduleFormula"],
  schedule: ["tvSchedule", "scores", "standings", "playoffs", "teams", "odds", "guideScheduleFormula", "predict"],
  team: ["standings", "playoffs", "predictor", "scores", "tvSchedule", "injuries", "stats", "matchups", "superBowlOdds"],
  roster: ["injuries", "stats", "standings", "tvSchedule", "scores", "teams", "guideInjuryReport", "predict"],
  matchup: ["odds", "scores", "standings", "injuries", "playoffs", "matchups", "oddsCalculator", "predict"],
  stats: ["teams", "standings", "injuries", "scores", "powerRankings", "playoffs", "predict", "superBowl"],
  playoffs: ["predictor", "eliminated", "draftOrder", "playoffs", "standings", "superBowlOdds", "powerRankings", "scores", "schedule", "guidePlayoffs", "widgets", "predict"],
  odds: ["oddsCalculator", "scores", "tvSchedule", "superBowlOdds", "playoffs", "injuries", "standings", "predict"],
  injuries: ["guideInjuryReport", "tvSchedule", "scores", "odds", "stats", "teams", "standings", "predict"],
  "power-rankings": ["standings", "playoffs", "draftOrder", "superBowlOdds", "scores", "stats", "teams", "matchups", "predict"],
  "super-bowl": ["superBowlOdds", "squares", "propBets", "playoffs", "standings", "scores", "widgets", "predict"],
  blog: ["standings", "scores", "tvSchedule", "playoffs", "odds", "stats", "widgets", "squares"],
};

export async function RelatedNflHubs({
  context,
  excludeHref,
  heading,
}: {
  context: NflHubContext;
  excludeHref?: string;
  heading?: string;
}) {
  const { t } = await getI18n();
  heading ??= t("hubs.heading");
  const keys = CONTEXT_KEYS[context] ?? CONTEXT_KEYS.standings;
  const links = keys
    .filter((key) => HUB_CATALOG[key] && HUB_CATALOG[key]!.href !== excludeHref)
    .slice(0, 8)
    .map((key) => ({ ...HUB_CATALOG[key]!, label: t(`hubs.${key}.label` as MessageKey), hint: t(`hubs.${key}.hint` as MessageKey) }));

  return (
    <section aria-label={heading} className="mt-8 rounded-2xl border border-brand-border bg-brand-surface p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-brand-text">{heading}</h2>
        <Link href="/nfl" className="text-xs font-semibold text-brand-primary hover:underline">
          {t("hubs.all")} →
        </Link>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between gap-2 rounded-xl border border-brand-border bg-brand-surface2/60 px-3 py-2.5 transition hover:border-brand-primary hover:bg-brand-primary/5"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-brand-text group-hover:text-brand-primary">
                {item.label}
              </span>
              <span className="block truncate text-[11px] text-brand-muted">{item.hint}</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-brand-muted group-hover:text-brand-primary" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
