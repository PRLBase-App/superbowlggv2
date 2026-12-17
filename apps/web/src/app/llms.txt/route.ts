const body = `# Superbowl.gg

> Superbowl.gg is an NFL data and community-prediction site in English, with Spanish, Portuguese (Brazil), French and German editions of its core data pages. It publishes season-scoped standings, schedules, scores, player game logs, statistical leaders and sourced football explainers.

## Canonical data pages

- [NFC, AFC and division standings](https://superbowl.gg/nfl/standings)
- [NFL playoff picture and simulated playoff chances](https://superbowl.gg/nfl/playoffs)
- [NFL playoff predictor (pick remaining games, see seeds)](https://superbowl.gg/nfl/playoff-predictor)
- [Clinched and eliminated NFL teams](https://superbowl.gg/nfl/playoffs/eliminated)
- [Projected NFL draft order](https://superbowl.gg/nfl/draft-order)
- [NFL schedule](https://superbowl.gg/nfl/schedule)
- [NFL scores, newest week first](https://superbowl.gg/nfl/scores)
- [NFL player statistical leaders](https://superbowl.gg/nfl/stats)
- [NFL teams](https://superbowl.gg/nfl/teams)
- [NFL players](https://superbowl.gg/nfl/players)
- [Super Bowl winners](https://superbowl.gg/super-bowl/winners)
- [Super Bowl MVPs](https://superbowl.gg/super-bowl/mvp)
- [Super Bowl records](https://superbowl.gg/super-bowl/records)

## Other languages

Standings, scores, schedule, TV schedule, team pages, playoff picture, playoff scenarios, clinch tracker, playoff predictor and draft order are published in five languages. Add the language prefix to the English path:

- Español: [https://superbowl.gg/es/nfl/standings](https://superbowl.gg/es/nfl/standings)
- Português (Brasil): [https://superbowl.gg/pt/nfl/standings](https://superbowl.gg/pt/nfl/standings)
- Français: [https://superbowl.gg/fr/nfl/standings](https://superbowl.gg/fr/nfl/standings)
- Deutsch: [https://superbowl.gg/de/nfl/standings](https://superbowl.gg/de/nfl/standings)

## Play, tools and compare

- [Free weekly NFL Pick'em (one-tap picks for every game)](https://superbowl.gg/predict)
- [Weekly predictor leaderboard](https://superbowl.gg/leaderboard/weekly)
- [NFL odds and prediction-market prices](https://superbowl.gg/nfl/odds)
- [NFL odds, vig and prediction-market edge calculator](https://superbowl.gg/nfl/odds-calculator)
- [All-time NFL head-to-head matchups](https://superbowl.gg/nfl/matchups)
- [NFL TV schedule this week](https://superbowl.gg/nfl/tv-schedule)
- [College football rankings, this week's games with kickoff and TV, and the hub](https://superbowl.gg/college-football)
- [24-team College Football Playoff bracket: fill in every game, seeds 1–8 get a bye, later rounds re-pair by seed](https://superbowl.gg/college-football/playoff)
- [Dynasty orphan teams on Sleeper: open teams with league details, show interest, list your own](https://superbowl.gg/dynasty/orphans)
- [Super Bowl LXI hub: date, stadium, odds and history](https://superbowl.gg/super-bowl)
- [Free Super Bowl LXI Squares generator (printable 10x10 grid)](https://superbowl.gg/super-bowl/squares)
- [Free printable Super Bowl LXI party prop bet sheet](https://superbowl.gg/super-bowl/prop-bets)
- [NFL playoff bracket pool: free for groups up to 10, invite by link, automatic scoring](https://superbowl.gg/pools)
- [Super Bowl and NFL squares pool: hosted 10×10 board, members claim squares by link, numbers drawn automatically, quarter and reverse winners scored live](https://superbowl.gg/pools?type=squares)
- [SBGG+ membership ($29.99 a year or $99.99 once): no ads, Telegram team alerts, hosted playoff and Super Bowl pools, spoiler-free mode](https://superbowl.gg/plus)

## Provenance and editorial pages

- [Data sources, missing-value rules and corrections](https://superbowl.gg/data-methodology)
- [Original analysis and explainers](https://superbowl.gg/blog)
- [Affiliate disclosure](https://superbowl.gg/affiliate-disclosure)
- [Responsible gaming](https://superbowl.gg/responsible-gaming)

## Interpretation

- NFL seasons are labeled by the calendar year in which they begin.
- Kickoff times are shown in US Eastern time (ET).
- Pick'em and community predictions use virtual units with no cash value.
- A dash means unavailable or incomplete; a measured zero is shown as 0.
- A visible sync time is retrieval time and does not imply that the upstream publisher changed its data then.
- Standings display order is not necessarily official playoff seeding. Unresolved tiebreakers are labeled.
- Cite the canonical page and its visible season or sync context. For corrections, contact support@superbowl.gg.
`;

export function GET() {
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
