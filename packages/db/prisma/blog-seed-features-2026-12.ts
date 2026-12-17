import type { EditorialSeedArticle } from "./blog-seed";

/** Launch articles for the College Football hub, the 24-team playoff bracket and the dynasty orphan exchange. */
export const featureSeedArticles: EditorialSeedArticle[] = [
  {
    slug: "college-football-rankings-scores-hub-guide",
    title: "College Football Rankings, Scores and Kickoff Times in One Hub: A Guide",
    excerpt: "Our new college football hub puts the committee ranking, this week's games and kickoff times on one page. Here is what each section shows and how to read it.",
    category: "College Football",
    tags: ["college football", "CFB rankings", "college football scores", "CFB schedule"],
    featured: true,
    seoTitle: "College Football Rankings, Scores & Schedule Hub",
    seoDescription: "How to read the college football hub: the top 25 ranking, this week's games with kickoff times and TV, and where the data comes from.",
    publishedAt: "2026-12-18T10:00:00.000Z",
    sourceLinks: [
      { title: "ESPN college football", url: "https://www.espn.com/college-football/" },
      { title: "College Football Playoff", url: "https://collegefootballplayoff.com/" },
    ],
    body: `Most college football fans check three things every week: where their team ranks, what games are on, and when they kick off. Those answers are usually spread across different sites. The new college football hub on Superbowl.gg puts them on one page, with the playoff bracket one click away.

## What the hub shows

The hub has three parts. The first is the top 25 ranking, taken from the College Football Playoff selection committee when it is published, and from the AP Top 25 poll otherwise. We show the order exactly as published and never change it. Each row lists the team and its current record.

The second part is this week's games. Each card shows the matchup with the rank of ranked teams, the score or the status, the kickoff time in Eastern Time and the TV network when the feed lists one. Scores refresh about every five minutes while games are live.

The third part is the FAQ, which answers the questions we get most often about the rankings, the playoff format and how fresh the data is.

## Why the ranking can differ from the poll

The committee ranking and the AP poll are different products. The committee ranks teams to decide the playoff field, and it weighs résumé, strength of schedule and head-to-head results. The AP poll is a vote by sportswriters and does not decide the playoff. When both exist, the hub shows the committee ranking first, and it labels the source at the top of the table.

This matters in December. A team can rank high in the poll and lower in the committee ranking, and the playoff bracket follows the committee. For the bracket itself, see the [24-team playoff bracket](/college-football/playoff).

## Reading a game card

Kickoff times are shown in Eastern Time, followed by the broadcaster. Eastern Time is the reference zone for college football listings, so fans in other countries should convert from there. Our [kickoff conversion guide](/blog/nfl-kickoff-times-europe-uk-brazil-explained) shows the same method for the NFL, and the same logic applies to college games.

A card can show a game as scheduled, in progress or final. Postponed or moved games appear with the status the data feed gives, so check the broadcaster before you plan a watch party.

## Where the data comes from

The hub reads public ESPN feeds. Those feeds are not an official API, so fields can change without notice. If a feed does not answer, the page says so instead of showing old numbers as current. We do not change rankings, scores or times ourselves.

## How to use the hub during the season

Start on Saturday morning. Check the ranking for changes after the previous week, then scan the games for your team and the ranked opponents. Use the playoff bracket when a conference race or a playoff spot is in doubt, since the bracket shows what a result does to the field.

## Following one team through the season

Pick your team's name in the ranking and note its rank each week. Then look at its next game and the games of the ranked teams it has to beat or hope for. A team that climbs the poll but loses a head-to-head game can still fall in the committee order, which is why the two lists are worth comparing rather than reading separately.

For a team with a shot at the playoff, add the bracket to the routine. A single result can move a team from a bye to a first-round road game, so the bracket shows what each win or loss is worth before kickoff.

## Key takeaways

- The hub combines the committee ranking (or AP poll), this week's games and the playoff bracket on one page.
- Kickoff times are in Eastern Time, with the TV network when the feed lists one.
- The committee ranking decides the playoff field, and the AP poll does not.
- Scores come from a public ESPN feed, so fields can change; the page says when data is unavailable.

## FAQ

### Is the college football data official?

No. It comes from ESPN's public feeds. Official rankings are published by the College Football Playoff and the AP.

### Why does a game show no TV network?

The feed did not list one yet. Check the broadcaster directly before the game.

### How often does the page update?

Rankings refresh about every 30 minutes and scores about every five minutes while games are running.`,
  },
  {
    slug: "24-team-college-football-playoff-explained",
    title: "The 24-Team College Football Playoff Explained: Byes, Seeds and How Each Round Works",
    excerpt: "The College Football Playoff grows to 24 teams. Here is how the proposed format gives seeds 1 to 8 a bye, how the first round is paired, and what to watch for before the rules are final.",
    category: "College Football",
    tags: ["24-team playoff", "College Football Playoff", "CFP bracket", "college football seeds"],
    featured: true,
    seoTitle: "24-Team College Football Playoff Explained: Byes & Seeds",
    seoDescription: "How the 24-team College Football Playoff works: byes for seeds 1 to 8, first-round pairings, re-pairing by seed, and how to test it on the bracket simulator.",
    publishedAt: "2026-12-21T10:00:00.000Z",
    sourceLinks: [
      { title: "College Football Playoff", url: "https://collegefootballplayoff.com/" },
      { title: "ESPN college football", url: "https://www.espn.com/college-football/" },
    ],
    body: `The College Football Playoff has used a 12-team field since 2024. Reports from ESPN and the Associated Press in October and November 2026 said the playoff would expand to 24 teams beginning with the 2027 season. The format below follows those reports. Check the official College Football Playoff announcement for the final rules before you plan around any specific game.

## The field

Under the proposed format, 24 teams qualify. Their order is set by the selection committee's rankings, so seed 1 is the top-ranked team and seed 24 is the last team in. Conference champions may be included in the field, but the exact mechanics depend on the final rules. The seeding is what determines the bracket.

## Byes for seeds 1 to 8

The top eight seeds skip the first round. A bye is the biggest advantage in the new format: it gives a team a week to rest and prepare, while the other 16 teams play. In the 12-team format, only the top four seeds had a bye, so the change doubles the number of teams that skip the opening round.

## The first round

Seeds 9 through 24 play eight first-round games. The higher seed hosts each game. The natural pairings put the best remaining seed against the lowest, so seed 9 plays seed 24, seed 10 plays seed 23, and so on through seed 16 against seed 17.

Those are the pairings our simulator uses. They follow the usual top-and-bottom logic, and the official first-round matchups may be set differently, so treat them as a model.

## Later rounds

After each round, the remaining teams are re-paired by seed: the best remaining team plays the lowest remaining team. A bye team, such as seed 1, will face whichever team from the first round has the lowest seed among the survivors. That keeps the strongest teams apart until later rounds, but it also means a first-round upset can change a team's second-round opponent.

The bracket tool follows this rule. It only computes a round after every game of the previous round has a winner, so no later matchup is guessed.

## How many games are played

The format has 23 games in total: eight in the first round, eight in the second round, four in the quarterfinals, two in the semifinals and one championship game. The number of games matters for the schedule, because teams that play more games have less time between them.

## Using the bracket simulator

Open the [24-team playoff bracket](/college-football/playoff). It starts from the current committee ranking. Pick a winner in each game, and the later rounds fill in as you go. The chalk button fills every game with the higher seed, which shows the bracket if seeding holds. Reset clears your picks.

The simulator is for testing scenarios. It does not predict results, and it does not know injuries, weather or other information that matters on game day.

## What to watch before the rules are final

Three things are still open in the reporting: the exact second-round pairing, whether conference champions get automatic bids, and how teams outside the top 24 are treated. When the final format is published, we will update the bracket and this article.

## Why seeding matters more than the record

Under a bracket, the seed decides where a team plays and who it hosts. Two teams with similar records can land in very different places: one may get a bye and a home game, while the other travels to a higher seed. The committee ranking reflects that, which is why a movement of two or three spots can matter more than a single extra win.

This is also why the simulator starts from the ranking. It shows the path a team would face from where it currently sits, and how that path changes when a result shifts the seeds.

## Key takeaways

- The proposed 24-team format gives seeds 1 to 8 a first-round bye.
- Seeds 9 to 24 play eight first-round games, with the higher seed hosting.
- Later rounds re-pair the remaining teams by seed.
- The format has 23 games in total. Use the simulator to test scenarios before the official rules come out.

## FAQ

### When does the 24-team playoff start?

Reports say the 2027 season. Check the official College Football Playoff announcement for the final date.

### Do all 24 teams get a bye?

No. Only seeds 1 to 8 have a bye under the proposed format.

### Can I fill in the bracket myself?

Yes. The [bracket simulator](/college-football/playoff) lets you pick every game and see the later rounds.`,
  },
  {
    slug: "dynasty-orphan-teams-how-to-join",
    title: "Dynasty Orphan Teams on Sleeper: What They Are and How to Join One Safely",
    excerpt: "An orphan team is a dynasty roster with no manager. Here is what you get when you take one over, how to check a league before you join, and how our new exchange lists them.",
    category: "Dynasty Fantasy",
    tags: ["dynasty orphan teams", "Sleeper dynasty", "orphan team", "dynasty fantasy football"],
    featured: false,
    seoTitle: "Dynasty Orphan Teams on Sleeper: How to Join One",
    seoDescription: "What an orphan dynasty team is, what you inherit on Sleeper, how to check the league before joining, and how the new orphan exchange lists open teams.",
    publishedAt: "2026-12-23T10:00:00.000Z",
    sourceLinks: [
      { title: "Sleeper", url: "https://sleeper.com/" },
      { title: "Sleeper API documentation", url: "https://docs.sleeper.com/" },
    ],
    body: `In a dynasty fantasy football league, a team can lose its manager. The roster stays in the league as an orphan team until someone takes it over. Orphans are common in long-running leagues, and they are one of the easiest ways for a new manager to get into a competitive league without starting from scratch.

## What an orphan team is

An orphan is a roster with no owner. On Sleeper, the league still lists the team, its players, its draft picks and, in many leagues, its contracts. The commissioner decides who can take it over, and the league's rules apply from the first day.

Orphans come up for several reasons: a manager leaves the league, a manager retires from the hobby, or a league adds a team mid-season. The roster can be strong, rebuilding or somewhere in between.

## What you inherit

When you take over an orphan, you get the players, the picks and the salary or contract situation the league records. A team with a strong core and good picks is a good start. A team with aging players and little cap room needs a plan before the next draft.

Check the league's rules too. Some leagues use a rookie draft, a salary cap, contract extensions or a franchise tag. Each one changes what a team is worth.

## How to check a league before you join

Start with the league page on Sleeper. Look at the number of teams, the league type and the last season's activity. Then ask the commissioner about the rules, the fee structure and how transfers are handled. Ask to see the roster, the picks and any contract obligations in writing.

Our [orphan exchange](/dynasty/orphans) helps with the first step. Every listing is checked against Sleeper before it appears: the league must exist, it must be a dynasty league, and it must have a roster with no owner. The listing shows the league name, the season, the number of teams and any note from the commissioner.

## How the exchange works

If you have a Sleeper account and a verified Superbowl.gg account, you can express interest in an open orphan team. The owner of the listing sees how many people are interested, not who they are. Contact then happens on Sleeper, inside the league.

Commissioners and managers can list their own orphan teams the same way, and they can close a listing once the team has a new manager.

## What we do not handle

Superbowl.gg does not handle fees, transfers, contracts or payments between managers. If a league asks for money, agree the terms inside the league and check them against its own rules. If something seems wrong, do not send money outside the league's official process.

## Questions to ask the commissioner

Before you accept an orphan team, ask the commissioner for written answers to a few questions. Which contracts or salary obligations come with the roster? Is there a rookie draft pick you would inherit, and in what round? Are there any dues, buy-ins or payments the league expects, and how are they collected? What happens if you leave the league? Clear answers protect both sides, and a commissioner who gives them quickly is usually running the league well.

## Joining a league that is already running

Once you are in, read the league's rules and recent transactions before the next lineup deadline. Ask who handles trades, waivers and disputes, and whether the league keeps a rule book. Taking over a team in the middle of a season is easier when you know how the league's own process works.

## Key takeaways

- An orphan team has no manager. The league keeps its roster, players and picks.
- Before you join, check the league's rules, the roster, the picks and any contract obligations.
- Our exchange lists only dynasty leagues on Sleeper that have a verified orphan roster.
- Interest is visible to the owner as a count only. Contact happens on Sleeper.

## FAQ

### Are orphan teams only in dynasty leagues?

The exchange lists dynasty leagues only. Redraft and keeper leagues are not supported.

### Does Superbowl.gg take a fee for an orphan team?

No. The exchange is free to browse and to list. Fees between managers are agreed inside the league.

### Can I list my own orphan team?

Yes, if you have a Sleeper league with a roster that has no owner. Sign in and paste the league link on the [exchange page](/dynasty/orphans).`,
  },
];
