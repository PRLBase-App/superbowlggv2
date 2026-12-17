import { expansionSeedArticles } from "./blog-seed-expansion";
import { expansionSeedArticlesV2 } from "./blog-seed-expansion-2";
import { dailySeedArticlesPart1 } from "./blog-seed-daily-2026-12-part1";
import { dailySeedArticlesPart2 } from "./blog-seed-daily-2026-12-part2";
import { dailySeedArticlesPart3 } from "./blog-seed-daily-2026-12-part3";
import { featureSeedArticles } from "./blog-seed-features-2026-12";

export interface EditorialSeedArticle {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  tags: string[];
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string | null;
  sourceLinks: { title: string; url: string }[];
}

export const editorialAuthor = {
  slug: "superbowl-gg-editorial",
  name: "Superbowl.gg Editorial",
  type: "ORGANIZATION",
  role: "NFL research and data desk",
  bio: "The Superbowl.gg editorial desk combines official NFL information, clearly attributed reporting and provider-backed data. Articles separate verified facts from interpretation, identify their sources and never present community predictions as guaranteed outcomes.",
  websiteUrl: "https://superbowl.gg/blog",
};

export const editorialSeedArticles: EditorialSeedArticle[] = [
  {
    slug: "polymarket-vs-kalshi-vs-draftkings-nfl",
    title: "Polymarket vs Kalshi vs DraftKings for NFL Betting: Markets, Fees, Wallets & Availability",
    excerpt: "A source-backed comparison of NFL prediction markets and sportsbook bets, including fees, wallets, eligibility, liquidity, settlement and risk. Updated September 28, 2026.",
    category: "Odds Education",
    tags: ["Polymarket", "Kalshi", "DraftKings", "NFL prediction markets", "NFL betting"],
    featured: true,
    seoTitle: "Polymarket vs Kalshi vs DraftKings for NFL Betting",
    seoDescription: "Compare NFL markets, odds pricing, fees, wallet setup, state availability and payout rules across Polymarket, Kalshi and DraftKings.",
    publishedAt: "2026-09-28T10:00:00.000Z",
    sourceLinks: [
      { title: "Polymarket — trading fees", url: "https://docs.polymarket.com/trading/fees" },
      { title: "Polymarket — geographic restrictions", url: "https://docs.polymarket.com/api-reference/geoblock" },
      { title: "Polymarket — wallets and authentication", url: "https://docs.polymarket.com/trading/wallets-auth" },
      { title: "Kalshi — fees", url: "https://help.kalshi.com/en/articles/13823805-fees" },
      { title: "Kalshi — availability outside the United States", url: "https://help.kalshi.com/en/articles/14026044-can-i-trade-on-kalshi-from-outside-the-united-states" },
      { title: "dFlow — prediction-market lifecycle", url: "https://dflow.mintlify.app/build/recipes/prediction-markets/monitor-market-lifecycle" },
      { title: "DraftKings — Sportsbook glossary", url: "https://sportsbook.draftkings.com/help/glossary" },
    ],
    body: `Updated September 28, 2026. This comparison is educational, not a recommendation to trade or bet. Product terms, fees and permitted locations can change. Check each provider's current market rules and eligibility before acting.

## Three products that should not be conflated

Polymarket is a prediction-market platform where users trade outcome shares against other participants. Kalshi directly offers event contracts through a regulated exchange account. DraftKings Sportsbook accepts wagers at operator-set odds in places where its sportsbook is licensed. A price of 60¢ on a yes/no contract and a sportsbook's American odds can express a similar view, but they are **not interchangeable quotes**: fees, spread, payout, market rules and settlement can differ.

Superbowl.gg may also display **Kalshi markets on Solana via dFlow**. That is a separate route involving tokenized Kalshi exposure and a Solana wallet. It is not direct trading in a Kalshi account, and dFlow's application proof and eligibility requirements apply. We label that route explicitly wherever it appears.

| Question | Polymarket | Direct Kalshi | DraftKings Sportsbook |
| --- | --- | --- | --- |
| Typical product | Tradable outcome shares | Exchange event contracts | Sportsbook wagers |
| Account or wallet | Compatible wallet and provider authentication | Kalshi account and identity checks | Sportsbook account and identity checks |
| Price formation | Order book and available counterparties | Exchange order book | Sportsbook-posted odds |
| NFL market access on Superbowl.gg | Only after verified mapping and fresh quote | No direct account integration | Affiliate link only after approval |

## Prices, fees and liquidity

Compare the **total cost**, not just the headline probability. Order-book products have a bid and an ask; crossing the spread can cost more than a displayed midpoint suggests. Available size at the quoted price matters. An indicative quote can move or disappear before an order reaches the market. A sportsbook line has its own margin and may change independently of an exchange quote.

Polymarket's published schedule currently applies a taker fee to sports markets; its fee depends on share count and price, while maker fees are listed as zero. The published sports fee-rate parameter is 0.05, but **that is not a flat 5% charge on a stake**. Kalshi publishes a separate fee schedule, which can vary by market and order type. DraftKings prices incorporate the sportsbook's margin; promotions and rules can differ by jurisdiction. dFlow routes may add disclosed platform, network or routing costs. Verify a final quote, fee and expected payout at the point of action rather than using this article as a live price sheet.

## Wallets, accounts and funds

Polymarket's trading flow uses wallet signatures and provider credentials. The wallet signs; Superbowl.gg must never collect a private key. Direct Kalshi and DraftKings use their own customer accounts, identity checks and funding rails. dFlow's Solana route requires a supported wallet and a signed transaction after its proof flow succeeds. A connected wallet alone is not proof that a person may trade in a jurisdiction or that an account has sufficient funds.

## Availability and regulation

Geographic restrictions are provider-specific and change. Polymarket's published restriction list currently places Germany and the United States in a close-only group for new orders on both frontend and API. That does **not** say whether a person can use direct Kalshi or DraftKings in a particular location. Kalshi's international-access policy, DraftKings' state-by-state sportsbook availability and any dFlow proof/eligibility response must be checked separately. Superbowl.gg's market cards are informational; an external-market link never implies eligibility. No VPN or alternate route should be used to bypass a provider restriction.

## Settlement and operational risk

Read the exact market question, resolution source, cancellation rules and dispute process before entering a position. A football game's final score may not settle every market the same way: overtime, postponed games, player participation and data corrections can alter the applicable rules. Tokenized exposure adds smart-contract, bridge, network and custody-interface risks alongside the underlying market's resolution risk. Illiquidity can make an early exit costly or impossible, even when the final outcome later appears clear.

An NFL opinion is not a guaranteed return. Only risk funds you can afford to lose; do not chase losses. See our [responsible gaming resources](/responsible-gaming) and compare the [live NFL schedule](/nfl/schedule) with each provider's own event terms.

**Affiliate disclosure:** Superbowl.gg may earn a commission from an eligible DraftKings referral if a partner link is eventually enabled. That would not change the price you see on this page or make a bet safer. No DraftKings referral link is shown before an approved code and geo/age controls are configured. See the full [affiliate disclosure](/affiliate-disclosure).`,
  },
  {
    slug: "2026-nfl-season-guide-schedule-playoffs-super-bowl-lxi",
    title: "2026 NFL Season Guide: Schedule, Playoffs and Super Bowl LXI",
    excerpt: "The verified dates, schedule format and postseason path for the 2026 NFL season, from August roster decisions to Super Bowl LXI in February 2027.",
    category: "Season Guide",
    tags: ["2026 NFL season", "NFL schedule", "Super Bowl LXI", "NFL playoffs"],
    featured: true,
    seoTitle: "2026 NFL Season Guide: Schedule, Playoffs & Super Bowl LXI",
    seoDescription: "Complete 2026 NFL season calendar: regular-season dates, playoff schedule, seeding rules and Super Bowl LXI on Feb 14, 2027 at SoFi Stadium.",
    publishedAt: "2026-08-11T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — 2026–2027 important dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
      { title: "NFL Football Operations — how the NFL schedule is made", url: "https://operations.nfl.com/calendar-events/nfl-schedule/making-the-schedule" },
      { title: "NFL.com — official 2026 schedule", url: "https://www.nfl.com/schedules/2026/by-team" },
    ],
    body: `The 2026 NFL season starts long before the first regular-season snap. Training camps, preseason games, the roster reduction and the first league-wide injury reports all shape the information available before Week 1. This guide keeps those stages separate and follows the official convention: this is the **2026 NFL season**, even though its postseason ends with Super Bowl LXI in February 2027.

## The format: 32 teams, 272 games and one bye per club

The NFL has 32 teams split between the AFC and NFC. Each conference contains four four-team divisions. Every club plays 17 regular-season games across an 18-week schedule and receives one bye week. That creates 272 regular-season matchups before the postseason.

The opponent formula is more structured than it may appear. A team plays its three division opponents twice, one full division from its own conference, one full division from the other conference, two same-conference opponents based on the previous season's standings and one interconference opponent determined by the rotating formula. Dates and broadcast windows are then assigned around travel, stadium availability, rest, competitive balance and television requirements.

That distinction matters when reading strength-of-schedule claims. The opponents are determined by formula; the order, travel sequence and amount of rest are products of the final schedule.

## Important dates before Week 1

The Pro Football Hall of Fame Game opened the 2026 preseason on August 6. The three main preseason weekends run from August 13 through August 29. Preseason results do not count toward regular-season standings, and Superbowl.gg keeps them separate from the current-season statistical leaderboards.

The next major deadline is August 30, when clubs must reduce their active rosters to 53 players. Waiver claims connected to that reduction are processed the following day, after which clubs may establish practice squads under the league's rules. Those transactions can change depth charts immediately, so a July projection should not be treated as a final Week 1 roster.

Official regular-season injury-report procedures begin during September 6–12. Practice participation and game-status designations arrive on schedules determined by the day of each game. A current injury page should therefore distinguish confirmed club reports from older camp updates or speculation.

## Kickoff Weekend is September 9–14

The regular season begins with a rare Wednesday opener on September 9. New England visits Seattle in a rematch of Super Bowl LX, giving the Seahawks an immediate start to their title defense. On September 10, San Francisco and the Los Angeles Rams play at the Melbourne Cricket Ground in the NFL's first regular-season game in Australia.

The remainder of Kickoff Weekend is scheduled for Sunday, September 13 and Monday, September 14. The complete [Superbowl.gg game center](/games) uses the synchronized schedule, so later flex decisions and provider corrections can be reflected without silently rewriting an article.

## A genuinely international regular season

The league's official 2026 schedule contains nine international games. In addition to Melbourne, the listed host cities include Rio de Janeiro, London, Paris, Madrid, Munich and Mexico City. Travel distance, time-zone adaptation and the location of a team's bye can become relevant context, but none of those factors automatically determines a result.

For analysis, the correct approach is to compare the same information for both clubs: days of rest, location of the previous game, kickoff body-clock time and the sequence after returning home. A single “international game” label is too broad to function as a prediction by itself.

## Weeks 16–18 can still change

Not every late-season kickoff is fixed in August. The official schedule identifies flexible windows in Weeks 16 and 17, while Week 18 dates, times and networks are selected after Week 17. That flexibility helps the league place games with playoff consequences into appropriate broadcast windows.

For that reason, calendar exports and old screenshots should not be treated as permanent sources. The live [NFL schedule](/nfl/schedule) is the better destination for an exact kickoff once the season reaches December.

Week 18 is scheduled for January 9–10, 2027. At that point, division titles, the three wild-card places in each conference and the two first-round byes will be settled through record and the league's published tiebreaking procedures.

## The road through the 2027 postseason

The official 2026–2027 football calendar lists the postseason rounds as follows:

- Wild Card Weekend: January 16–18, 2027
- Divisional Playoffs: January 23–24, 2027
- AFC and NFC Championship Games: January 31, 2027
- Super Bowl LXI: February 14, 2027

Super Bowl LXI will be played at SoFi Stadium in Inglewood, California. Its participants are not known before the conference championship games, and Superbowl.gg will not invent a matchup, score or point spread in advance. Current markets belong on the [Super Bowl odds page](/super-bowl/odds) only after a configured provider supplies a verifiable timestamped market.

## How to use this guide during the season

Use this page for the stable structure and official calendar. Use live pages for information that changes: [scores](/nfl/scores), [standings](/nfl/standings), [injuries](/nfl/injuries), [statistics](/nfl/stats) and [the playoff picture](/nfl/playoffs). That separation keeps an evergreen guide useful without pretending that an August snapshot is current in December.

The central principle is simple: schedule facts come from the league and synchronized providers; predictions remain labeled opinions. When an official time, roster status or market changes, the live dataset should change with it.`,
  },
  {
    slug: "nfl-spread-vs-moneyline-explained",
    title: "NFL Spread vs. Moneyline: How the Markets Work",
    excerpt: "A practical explanation of moneylines, point spreads, totals, prices and pushes—plus why a market is not the same thing as a prediction.",
    category: "Odds Education",
    tags: ["NFL spread", "moneyline", "NFL odds", "point spread"],
    featured: true,
    seoTitle: "NFL Spread vs Moneyline: Point Spreads & Odds Explained",
    seoDescription: "Learn the exact difference between NFL moneylines, point spreads and over/under totals, including payouts, key numbers and pushes.",
    publishedAt: "2026-08-11T12:05:00.000Z",
    sourceLinks: [
      { title: "The Odds API — market and odds documentation", url: "https://the-odds-api.com/liveapi/guides/v4/" },
      { title: "American Gaming Association — responsible play resources", url: "https://www.americangaming.org/responsibility/responsible-play/" },
      { title: "Superbowl.gg — responsible gaming policy", url: "https://superbowl.gg/responsible-gaming" },
    ],
    body: `NFL odds pages often place several numbers beside the same game. Those numbers describe different markets, not competing ways to display one prediction. Understanding the distinction between a moneyline, a point spread, a total and the price attached to each selection is the first step toward reading an odds screen accurately.

Superbowl.gg records community predictions with virtual units. It does not accept wagers. Odds shown on the site must come from a configured provider and include enough context to identify the game, market, bookmaker and capture time.

## Moneyline: which team wins?

A moneyline is the simplest result market. The selection is the team that wins the game, without adding or subtracting points from the final score. The Odds API calls this head-to-head, or h2h, in its data model.

The price still matters. Two teams can be offered at different prices because the market does not view their chances as equal. In American odds, a negative number identifies the amount conventionally associated with returning 100 units of profit, while a positive number identifies the profit conventionally associated with risking 100 units. Decimal odds express the total return per unit, including the original unit.

For example, American odds near -110 correspond to decimal odds of roughly 1.91 before provider rounding. That conversion does not create an advantage; it only changes the display format.

## Point spread: result measured against a line

A point spread gives one team a virtual handicap and the other a virtual head start. If Seattle is -3.5 against New England, a Seattle spread selection needs Seattle to win by at least four points. A New England +3.5 selection can succeed if New England wins outright or loses by no more than three.

The half point prevents a tie against the spread. A whole-number spread can produce a push. If a favorite is -3 and wins by exactly three, neither side beats the line. Rules vary by operator, but a standard two-way market generally returns the stake on a push. On Superbowl.gg, supported virtual predictions can be settled as PUSH when the captured line and final score are equal.

The line and the price are separate fields. One bookmaker might offer -3 at one price while another offers -3.5 at another. Comparing only the price while ignoring the point creates a false comparison.

## Total: how many combined points?

A total, often called the over/under, is based on the combined score. If the total is 47.5, an over selection needs at least 48 combined points and an under selection needs 47 or fewer. A total of 47 can push when the teams combine for exactly 47.

Totals do not require choosing the winning team. A game can be close and high-scoring, one-sided and low-scoring, or any other combination. Weather, pace, field position and defensive touchdowns can all affect the total without changing which team was favored.

## Price is not probability without adjustment

Odds can be converted into an implied probability, but the raw percentages across all outcomes usually add to more than 100 percent. The difference is commonly called margin, hold or vig. It is one reason a displayed price should not be presented as a neutral scientific forecast.

To compare a two-outcome market, analysts can first convert both prices to implied probabilities and then normalize them so their total equals 100 percent. Even that produces a market-derived estimate, not certainty. The number can move and the game can still produce an upset.

## Why the capture time matters

“The spread” is incomplete without a timestamp and source. An opening line, a Tuesday line and a closing line can all be different. A prediction made at -2.5 should not later be graded using -3.5 simply because the market moved.

Superbowl.gg's data model therefore stores the line, price, bookmaker reference, provider and capture time with a prediction when a supported market exists. The settlement process uses the recorded selection rather than silently replacing it with a newer number.

## A compact comparison

| Market | Main question | Can it push? | Key fields |
| --- | --- | --- | --- |
| Moneyline | Who wins the game? | Usually no | Team and price |
| Spread | Does a team beat the handicap? | Yes, on whole points | Team, line and price |
| Total | Is the combined score above or below the line? | Yes, on whole points | Over/under, line and price |

## Markets describe expectations, not guarantees

A favorite can lose. An underdog can win. A correct moneyline opinion can coexist with an incorrect spread opinion because the questions are different. Historical trends do not remove that uncertainty, and a line move after publication does not retroactively make an earlier prediction dishonest if the original snapshot is preserved.

That is why responsible analysis should show its assumptions, source and time. The [current NFL odds page](/nfl/odds) displays real provider markets when available; the [prediction guide](/how-it-works) explains how virtual community picks are recorded. Neither is a promise of profit, and no outcome should be framed as risk-free.`,
  },
  {
    slug: "why-nfl-super-bowl-odds-move",
    title: "Why NFL and Super Bowl Odds Move",
    excerpt: "Injuries, new information, bookmaker prices and market activity can all change a line. Here is how to read movement without inventing a story around it.",
    category: "Odds Education",
    tags: ["Super Bowl odds", "line movement", "NFL betting lines", "odds history"],
    featured: false,
    seoTitle: "Why NFL Odds Move: Line Movement & Super Bowl Markets",
    seoDescription: "See why NFL spreads, totals and Super Bowl odds shift — from injury reports and sharp action to weather and public betting splits.",
    publishedAt: "2026-08-11T12:10:00.000Z",
    sourceLinks: [
      { title: "The Odds API — historical odds snapshots", url: "https://the-odds-api.com/liveapi/guides/v4/" },
      { title: "NFL Football Operations — 2026–2027 injury-report dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
      { title: "American Gaming Association — responsible play", url: "https://www.americangaming.org/responsibility/responsible-play/" },
    ],
    body: `An NFL line is a time-stamped market value, not a permanent label attached to a matchup. The same bookmaker can publish one spread when a market opens and a different spread later in the week. Different bookmakers can also disagree at the same moment. Any useful line-movement analysis must preserve those differences instead of collapsing them into one unexplained number.

## New information changes expectations

Player availability is the clearest example. Quarterback, offensive line, pass-rush and secondary news can change how a market evaluates both the side and total. But responsible analysis should wait for attributable information. A social-media rumor and an official club injury designation are not equivalent sources.

For the 2026 regular season, the NFL's calendar specifies practice-report and game-status deadlines based on the day of the game. It also requires an update when a player's condition changes after the initial game-status report. Those official windows help explain why movement can cluster around certain times of the week.

Weather information can evolve in a similar way. A forecast several days before kickoff contains more uncertainty than observed conditions near game time. Wind can matter to deep passing and kicking, while rain may affect footing and ball security. “Bad weather” alone is not a complete quantitative argument.

## The line and price can move independently

Suppose a favorite opens -3 at a particular price. A bookmaker can first change the price while leaving the spread at -3. If pressure continues, it can move the line to -3.5 and reset the price. An analyst who reports only “the spread moved half a point” misses the earlier price movement.

Moneylines and totals have the same issue. The visible number is one coordinate in a larger market:

- market type: moneyline, spread or total
- selected outcome
- point or total, when applicable
- price
- bookmaker
- provider capture time

Without those fields, two screenshots cannot be compared reliably.

## Bookmakers do not have to move together

Sportsbooks manage their own prices, customers and risk. One book can move before another; another may use a different half point or a different price at the same spread. An average can be helpful, but it can also hide the range across books.

This is why Superbowl.gg stores bookmaker-level snapshots rather than claiming a single universal “Vegas line.” The [NFL odds page](/nfl/odds) should be read as a collection of current provider observations. If the configured provider has no market, the site displays no invented substitute.

## Opening, current and closing lines answer different questions

An opening line describes the market when it was first made available at the source being tracked. A current line describes a later snapshot. A closing line is normally the final widely available price before the event begins, but its exact definition still depends on the source and capture time.

Historical analysis needs to identify which one it uses. Comparing an opening spread from one archive with a closing price from another can create false movement. The Odds API's historical products model past data as timestamped snapshots and return the closest snapshot at or before a requested time. That is a much clearer concept than treating a historical line as timeless.

## Movement is evidence of change, not proof of cause

It is tempting to look at an injury headline and state that it caused every market move. Sometimes the timing supports that inference; sometimes the market had already changed or several events occurred together. A careful article should use language such as “the move followed” or “the timing is consistent with,” unless a market maker or other direct source confirms causation.

The same caution applies to labels such as sharp money or public money. Without a sourced handle or ticket dataset, those phrases are guesses. Price movement alone does not reveal who placed wagers or why a bookmaker changed its number.

## Super Bowl markets have an especially long lifecycle

Super Bowl futures can exist before the regular season, while the final matchup line exists only after the conference championships determine the participants. Those are different markets. A July championship future for one team cannot be compared directly with a February game moneyline.

When the matchup is known, the spread can move through two weeks of player, practice and market information. A credible archive records when each observation occurred. The [Super Bowl odds hub](/super-bowl/odds) therefore separates current provider data from [historical results](/super-bowl/history).

## A practical checklist for reading a move

Before drawing a conclusion, ask:

1. Is this the same bookmaker and market?
2. Are both the point and price recorded?
3. What are the exact capture times?
4. Did official injury, roster or weather information arrive between snapshots?
5. Is the claimed cause sourced or merely inferred?
6. Has the game already started, turning the comparison into a live-market question?

Line movement can add context to an NFL matchup, but it does not eliminate uncertainty. It should be documented with the same discipline as a score or injury status: source first, timestamp second, interpretation clearly labeled.`,
  },
  {
    slug: "nfl-playoff-seeding-tiebreakers-explained",
    title: "NFL Playoff Seeding and Tiebreakers Explained",
    excerpt: "How 14 teams qualify, why division champions receive the top four seeds, who gets the bye and how the NFL separates tied records.",
    category: "Playoffs",
    tags: ["NFL playoffs", "NFL tiebreakers", "playoff seeding", "wild card"],
    featured: false,
    seoTitle: "NFL Playoff Seeding & Tiebreakers Explained for 2026",
    seoDescription: "A clear guide to the 14-team NFL playoff format, wild-card seeds, first-round byes and official division and conference tiebreakers.",
    publishedAt: "2026-08-11T12:15:00.000Z",
    sourceLinks: [
      { title: "NFL.com — official tiebreaking procedures", url: "https://www.nfl.com/news/nfl-tiebreaking-procedures" },
      { title: "NFL Football Operations — collective bargaining agreement overview", url: "https://operations.nfl.com/programs-initiatives/player-development-partnership/collective-bargaining-agreement" },
      { title: "NFL Football Operations — 2026–2027 postseason dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
    ],
    body: `The NFL playoff race is not one league-wide table. The AFC and NFC each produce their own seven-team field, and the order reflects division championships before wild-card records. Understanding that structure prevents a common mistake: assuming the seven best records in a conference are always seeded one through seven.

## Four division champions and three wild cards per conference

Each conference contains four divisions. The winner of every division qualifies for the postseason, producing four division champions in the AFC and four in the NFC. Three additional non-division winners with the best qualifying records become wild cards in each conference.

That creates 14 playoff teams overall: seven AFC teams and seven NFC teams.

The four division champions receive seeds 1–4. The three wild cards receive seeds 5–7. As a result, a wild-card club can have a better record than a division champion and still be seeded lower for the opening round under the current structure.

## Only the No. 1 seed receives a first-round bye

The top seed in each conference does not play on Wild Card Weekend. The other six teams play three games:

- No. 2 hosts No. 7
- No. 3 hosts No. 6
- No. 4 hosts No. 5

The winners join the No. 1 seed in the Divisional Playoffs. The NFL bracket is not a fixed March-style path where teams ignore later results. The top remaining seed hosts the lowest remaining seed in the divisional round.

For the 2026 season, Wild Card Weekend is scheduled for January 16–18, 2027. The divisional round follows January 23–24, the conference championships are January 31 and Super Bowl LXI is February 14.

## Winning percentage includes ties

The standings compare won-lost-tied percentages. An NFL tie counts as half a win and half a loss for this calculation. If clubs finish with the same percentage, the league applies a published sequence of tiebreakers until the order is resolved.

There are separate procedures for a tie inside one division and for wild-card selection between clubs from different divisions. There are also separate paths for two-team and multi-team ties.

## Two clubs tied inside a division

The official sequence begins with:

1. Head-to-head record between the clubs
2. Division record
3. Record in common games
4. Conference record
5. Strength of victory
6. Strength of schedule

If the tie survives, the procedure continues through combined rankings in points scored and allowed, net points, net touchdowns and eventually a coin toss. The later steps are rare, but they are part of the published rules.

Strength of victory and strength of schedule are not the same measure. Strength of victory considers the records of teams a club defeated. Strength of schedule considers the records of all opponents.

## Wild-card tiebreakers

For two clubs from different divisions competing for a wild-card position, head-to-head applies if they played each other. The next major tests include conference record and record in common games when the minimum common-game requirement is met, followed by strength of victory and strength of schedule.

When multiple clubs from the same division are part of a wild-card tie, the league first uses the division procedure to reduce that division to one representative. This prevents one division from entering several teams into the same cross-division comparison at once.

## Multi-team ties can restart

The multi-team procedure is not simply applied once from top to bottom. When one or more clubs are eliminated and two remain, the league can restart at Step 1 of the applicable two-club format. When one club wins a multi-team tiebreaker, the remaining clubs can also revert to the start of the relevant process for the next position.

This restart rule is why a manually constructed playoff table can disagree with an official bracket even when it contains the correct records. The order of the procedure matters.

## What standings pages should show

A useful [NFL standings page](/nfl/standings) should present record, division and conference context without claiming that a September order is a final playoff seed. Early in the season, many clubs are tied and some tiebreaker inputs have not accumulated enough games to apply cleanly.

The [playoff picture](/nfl/playoffs) becomes more informative as teams complete common, division and conference matchups. Clinch labels should come from verified outcomes, not a manually invented scenario.

## Why the No. 1 seed matters

The only bye removes one elimination game and guarantees a divisional-round home game. It is therefore materially different from finishing second. Division titles also matter because seeds 2–4 host on Wild Card Weekend even when a wild-card opponent owns a stronger record.

None of this determines who will win. Seeding describes qualification, home field and opponent assignment. Predictions belong in a separate analysis, and any playoff projection should state the current records and tiebreak assumptions used.`,
  },
  {
    slug: "2026-nfl-week-1-matchup-guide",
    title: "2026 NFL Week 1 Matchup Guide: What to Track Before Kickoff",
    excerpt: "The official opening-week showcase games and the roster, travel, injury and market information that should be checked before making a prediction.",
    category: "Matchup Guide",
    tags: ["NFL Week 1", "2026 NFL schedule", "NFL matchups", "NFL predictions"],
    featured: true,
    seoTitle: "2026 NFL Week 1 Matchup Guide & Key Opening Games",
    seoDescription: "Key matchups from the 2026 NFL Week 1 schedule plus the verified stats, injury news and schedule spots that matter before kickoff.",
    publishedAt: "2026-08-11T12:20:00.000Z",
    sourceLinks: [
      { title: "NFL.com — complete 2026 Week 1 schedule", url: "https://www.nfl.com/news/2026-nfl-schedule-release-complete-slate-of-week-1-games" },
      { title: "NFL.com — 2026 schedule release", url: "https://www.nfl.com/nfl-schedule-release/" },
      { title: "NFL Football Operations — 2026–2027 important dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
    ],
    body: `Week 1 creates the widest gap between attention and reliable current-season evidence. Depth charts are still settling, preseason usage is selective and no club has a 2026 regular-season statistical sample. A useful preview should identify what is known, what will change before kickoff and what remains opinion.

The NFL has published the complete opening-week slate. Four showcase windows illustrate how different the preparation questions can be.

## Wednesday, September 9: New England at Seattle

Seattle opens its championship defense at Lumen Field against the team it defeated in Super Bowl LX. The Seahawks beat the Patriots 29–13 in February, so the opener is an immediate rematch rather than a generic interconference game.

The previous result is relevant context, not a score prediction. Both rosters have passed through free agency, the draft and an entire summer. Before kickoff, compare the final 53-player rosters, offensive line combinations, backfield roles and official game-status reports. Do not assume every Super Bowl matchup or personnel advantage remains unchanged seven months later.

The Wednesday date also changes the reporting calendar. The NFL's 2026 dates specify earlier practice and game-status reporting for a Wednesday game. A preview written on a normal Sunday-game timetable could miss the final designation window.

## Thursday, September 10: San Francisco vs. Los Angeles Rams in Melbourne

The 49ers and Rams meet at the Melbourne Cricket Ground in the NFL's first regular-season game in Australia. It is also a division game, which means the result contributes immediately to the NFC West standings and any later division-record tiebreaker.

Travel is the obvious storyline, but it needs precision. Both clubs are traveling, and the relevant questions include arrival schedule, practice location, body-clock kickoff time and the sequence of games after the return. The neutral-site label does not by itself favor one side.

The [live game page](/games) should be used for the verified kickoff and provider markets. If a spread moves during the week, compare the same bookmaker, point, price and timestamp rather than attributing every move to travel.

## Sunday night, September 13: Dallas at the New York Giants

Dallas and New York open with a division game at MetLife Stadium. Division familiarity can reduce the value of broad season narratives because coaches and players have recent film against the same opponent, but turnover on either roster can change the matchup.

For this game, watch the line of scrimmage and early-down efficiency rather than relying only on total yardage. Negative plays, pressure allowed without blitzing, third-and-long frequency and field position can explain a result more clearly than a raw yard total assembled while trailing.

Because the game is on Sunday, its standard injury-report sequence differs from the Wednesday and Thursday openers. Status labels should be checked again after Friday and for any required updates before inactives are announced.

## Monday night, September 14: Denver at Kansas City

The Broncos visit the Chiefs in the Monday night opener. A Monday game offers an additional day after the main Sunday slate, but the official report deadlines also shift. The market may react during the weekend to practice information or status changes.

Division games can eventually affect head-to-head and division-record tiebreakers. In Week 1, however, it is too early to describe any result as deciding the AFC West. It is one of six division games each club plays.

## The roster checkpoint comes first

Clubs reduce to 53 players on August 30. Waivers and practice-squad formation follow. Until that process is complete, a preview should avoid treating a camp depth chart as a final active roster.

Key questions include:

- Which offensive line combination is healthy and expected to start?
- Which players return kicks or handle short-yardage roles?
- Are rookies working with the first team or only projected to do so?
- Has a player moved to reserve status?
- Which changes are confirmed by the club or league transaction record?

## Preseason performance needs context

Preseason football can reveal alignment, role and availability, but playing time varies dramatically. A team can win without using its regular-season quarterback or primary scheme. Treating preseason point differential as a direct regular-season forecast ignores who played and what the coaching staff was trying to evaluate.

The more useful observations are role-based: who lined up with starters, who handled pass protection, who played special teams and whether an injury changed participation. Even those observations should be updated after roster cuts.

## Do not publish a line that does not exist

Superbowl.gg only shows an odds market after a configured provider returns one for the verified game. If a bookmaker has not posted a supported Week 1 market, the correct value is unavailable—not an estimate created for an article.

When a community prediction is published, its captured line and price remain part of the record. The final result is settled against that snapshot after the provider confirms the score. Readers can inspect current games in the [game center](/games), compare [NFL odds](/nfl/odds) and keep opinion separate from the official [schedule](/nfl/schedule).

## The Week 1 rule: update before you conclude

The opening slate is now official, but the final rosters, injury designations and market snapshots are not frozen on August 11. The responsible workflow is to build a hypothesis, list the evidence it requires and update it when the official information arrives. That produces a useful preview without pretending the uncertainty has disappeared.`,
  },
  {
    slug: "nfl-stats-that-matter-weekly-analysis",
    title: "Weekly NFL Stat Trends: Five Signals We Track Beyond Total Yards",
    excerpt: "Turnovers, down-to-down efficiency, pressure, explosiveness and situation explain more than a single box-score yardage total.",
    category: "Stats Lab",
    tags: ["NFL stats", "NFL analytics", "EPA", "Next Gen Stats"],
    featured: false,
    seoTitle: "Five NFL Stats That Matter Beyond Total Yards",
    seoDescription: "A practical NFL analytics guide to turnovers, efficiency, pressure, explosive plays and situational context for weekly matchup analysis.",
    publishedAt: "2026-08-11T12:25:00.000Z",
    sourceLinks: [
      { title: "nflverse — open NFL data and analytics tools", url: "https://github.com/nflverse" },
      { title: "nflfastR — play-by-play models and data", url: "https://github.com/nflverse/nflfastR" },
      { title: "NFL Next Gen Stats — glossary", url: "https://nextgenstats.nfl.com/glossary" },
    ],
    body: `Total yards are descriptive, but they are not a complete explanation of an NFL game. A team trailing by three scores can accumulate passing yards against softer coverage. A winning team can protect a short field and finish with fewer yards. Weekly analysis becomes more useful when it combines the box score with play context.

Superbowl.gg's 2026 leaderboards remain empty until genuine 2026 regular-season games produce data. Preseason production and previous-season totals are not relabeled as current. Once the sample begins, these are five signal groups worth tracking.

## 1. Turnovers—and the opportunities behind them

Turnover margin changes possessions and field position, so it often has an immediate relationship with the final score. But turnovers can also be volatile. A tipped pass, a dropped interception and a fumble that bounces out of bounds can create very different box-score outcomes from similar underlying danger.

A good review records the actual interceptions and fumbles lost, then asks how they occurred. Was the quarterback pressured? Did the receiver deflect the ball? Did a defender drop another possible interception? Was the offense repeatedly placed in obvious passing situations?

For forward-looking analysis, the process behind a turnover is usually more reusable than assuming the same margin will repeat every week.

## 2. Down-to-down efficiency

Play-by-play models such as those available through nflfastR estimate Expected Points Added, or EPA, by comparing the value of the game state before and after a play. Success rate then asks how often an offense produces a positive result under the selected definition.

These measures add context that total yards omit. A five-yard gain on third-and-four is different from a five-yard gain on third-and-12. A one-yard touchdown is valuable even though it barely changes the yardage column.

No single model is official truth. nflfastR itself documents its model fields and data limitations. An article should name the dataset, season range, filters and whether kneel-downs, spikes or garbage-time plays were removed.

## 3. Pressure and time to throw

Sacks are important but incomplete. A defense can hurry a passer into an incompletion without recording a sack, while a quarterback can create a sack by holding the ball after the initial protection works.

NFL Next Gen Stats defines Time to Throw as the elapsed time from snap to throw on pass attempts, excluding sacks. Its passing metrics also include intended air yards, completion probability and completion percentage above expectation. Together, those fields can help distinguish quick-game design, aggressive depth and quarterback execution.

When proprietary tracking data is unavailable, public analysis should say so. Pressure rate from one provider should not be silently compared with a differently defined rate from another.

## 4. Explosive plays and air-yard profile

Two offenses can finish with the same yardage through different paths. One may sustain long drives; another may create a few gains of 30 or more yards. Explosive plays change scoring probability and can hide inconsistent early-down performance.

Intended air yards help describe how far downfield a quarterback is targeting, while completed air yards show the depth of successful passes. Receiver separation, yards after catch and protection all influence the final result. A high average can also come from a small number of attempts, so volume belongs beside the rate.

For rushing analysis, distinguish yards before contact, yards after contact and the defensive box when the source provides them. A generic yards-per-carry number can be distorted by one long run or quarterback scrambles.

## 5. Situation: third down, red zone, field position and game state

Third-down conversion rate is visible and useful, but the average distance matters. An offense facing third-and-two is not solving the same problem as one repeatedly facing third-and-nine. Early-down penalties, sacks and unsuccessful runs can create the difference.

Red-zone touchdown rate, starting field position and time remaining add similar context. Time of possession by itself does not award points; it can reflect an efficient offense or a team running plays while behind. The sequence of possessions matters more than declaring that the team with the ball longer “controlled” every game.

## Sample size is part of the statistic

Week 1 rates are based on one opponent and a small number of plays. By Week 4, the sample is larger but still shaped by opponent quality and game scripts. A responsible trend report shows attempts or plays beside percentages and avoids presenting a one-week split as a permanent identity.

It should also compare like with like. Regular-season 2026 data belongs against the same stage of another season or against a clearly labeled prior-season baseline—not an unlabeled mixture of preseason and playoff games.

## How Superbowl.gg applies the framework

The [NFL stats page](/nfl/stats) publishes provider-backed player totals after actual games. Individual [game pages](/games) can show team and player box-score fields tied to the verified matchup. Editorial analysis can add play-level context when the cited source supports it.

The hierarchy is deliberate:

1. Verify the game, teams, score and sample.
2. Report the observed statistic and definition.
3. Explain the game context.
4. Label the interpretation.
5. Keep any prediction separate from the verified result.

That approach does not produce a guaranteed pick. It produces an analysis another reader can inspect, challenge and update when the next game adds evidence.`,
  },
  {
    slug: "nfl-injury-report-practice-game-status-explained",
    title: "NFL Injury Reports Explained: Practice Status vs. Game Status",
    excerpt: "Did not participate, limited, full, questionable, doubtful and out describe different things. Here is how the official reporting sequence works.",
    category: "Injuries",
    tags: ["NFL injury report", "questionable", "practice report", "NFL injuries"],
    featured: false,
    seoTitle: "NFL Injury Report Statuses: DNP, Limited & Questionable",
    seoDescription: "What NFL practice participation (DNP, Limited, Full) and game-status tags mean, reporting deadlines & when players still suit up.",
    publishedAt: "2026-08-11T12:30:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — 2026–2027 reporting calendar", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
      { title: "NFL Personnel (Injury) Report Policy", url: "https://operations.nfl.com/media/2683/2017-nfl-injury-report-policy.pdf" },
      { title: "Superbowl.gg — current NFL injuries", url: "https://superbowl.gg/nfl/injuries" },
    ],
    body: `An NFL practice report and an NFL game-status report answer different questions. Combining their labels into one generic “injury status” can make a player appear more or less available than the club actually reported.

The league's 2026–2027 calendar continues to require both reports during the regular season and postseason. Deadlines vary with the day of the game, and clubs must update a status when a player's condition changes after the initial game-status report.

## Practice participation describes that day's work

The practice report uses participation categories:

- **Did Not Participate (DNP):** the player did not participate in practice.
- **Limited Participation:** the player took fewer repetitions than a normal member of the position group or was otherwise limited under the policy.
- **Full Participation:** the player completed the normal workload despite being listed for an injury or condition.

These labels describe practice, not a guaranteed game outcome. A veteran can be limited and still play. A player can practice fully and later experience a setback. The body part or reason attached to the listing adds necessary context.

Rest can also appear on a practice report. The policy distinguishes a non-injury-related rest designation from an injury that affects availability. A rest day should not be converted into a game-status label that the club did not issue.

## Game status addresses expected availability

The game-status report uses categories such as:

- **Out:** the player will not play.
- **Doubtful:** the player is unlikely to play.
- **Questionable:** it is uncertain whether the player will play.

A player who appeared on a practice report may be omitted from the final game-status report when the club is certain he will play under the policy. That omission is meaningful; it should not be replaced by the last practice label on a current injury page.

The active/inactive list released near kickoff is the final operational answer for that game. “Questionable” on Friday and inactive on Sunday are not conflicting facts; they are updates at different times.

## Reporting days depend on kickoff day

For a standard Sunday game, practice reports are normally filed Wednesday, Thursday and Friday, with the game-status report on Friday. The 2026 calendar specifies different sequences for games played Wednesday, Thursday, Friday, Saturday and Monday.

That matters immediately in 2026 because Kickoff Weekend includes Wednesday, Thursday, Sunday and Monday games. A preview cannot apply the Sunday reporting cadence to the New England–Seattle opener or the Melbourne game one day later.

On days when a team practices, the calendar says an estimated practice report is not acceptable. Estimated participation is used in defined circumstances when a walkthrough or no practice occurs; it should remain labeled as an estimate.

## Reserve-list status is a separate layer

Injured Reserve, Physically Unable to Perform and other reserve categories concern roster eligibility, not just a one-game designation. A player designated for return can practice under the applicable rules before being activated. Seeing practice activity does not automatically mean the player is on the active game roster.

A clear injury page therefore separates:

1. roster status
2. daily practice participation
3. final game status
4. active/inactive status near kickoff

Collapsing them into one badge loses information.

## How injury news affects analysis

Availability is only the first question. Role and replacement quality determine the football impact. An absent starting tackle can change protection help and route timing; a missing corner can change coverage assignments; a limited running back can redistribute touches without removing the entire rushing plan.

Responsible matchup analysis identifies the confirmed status, the likely replacement based on sourced depth-chart evidence and the specific matchup mechanism. It does not assign a made-up point value to every injury.

Odds can move near report deadlines, but timing alone does not prove causation. To discuss a move, preserve the bookmaker, line, price and capture time, then state whether the injury information arrived between those snapshots.

## What Superbowl.gg displays

The [NFL injuries page](/nfl/injuries) is backed by synchronized records and timestamps. It should not fill an empty current-season feed with a prior year's statuses. Player pages can preserve historical context, while game pages connect an injury record to a specific matchup when the provider supplies that relationship.

Before relying on any card, check the reported and updated times. An old “questionable” label after the inactive list is released is stale even if it was accurate when first published.

## A reader's checklist

- Is this a practice label, game-status label or roster status?
- Which day and game schedule does it apply to?
- Is participation actual or estimated?
- Has the club issued an update?
- Is the player active at kickoff?
- Is the claimed football impact sourced or interpreted?

Injury reports reduce uncertainty; they do not remove it. Keeping each stage and timestamp visible is the most accurate way to use them.`,
  },
  {
    slug: "super-bowl-results-point-spread-history",
    title: "Super Bowl Results and Point Spreads: How to Read the History",
    excerpt: "Recent championship scores beside archived consensus spreads, with an important warning about sources, timestamps and small-sample trends.",
    category: "Super Bowl History",
    tags: ["Super Bowl spread", "Super Bowl results", "Super Bowl line", "Super Bowl history"],
    featured: false,
    seoTitle: "Super Bowl Point Spread History & Recent Results (1967–2026)",
    seoDescription: "Review recent Super Bowl final scores, point spreads and underdogs who covered — including Super Bowl LX — with full historical context.",
    publishedAt: "2026-08-11T12:35:00.000Z",
    sourceLinks: [
      { title: "Covers — Super Bowl point spread archive", url: "https://www.covers.com/sportsoddshistory/nfl-super-bowl/" },
      { title: "NFL.com — Super Bowl champions and scores", url: "https://www.nfl.com/news/super-bowl-champions-09000d5d826acbde" },
      { title: "The Odds API — historical snapshot methodology", url: "https://the-odds-api.com/liveapi/guides/v4/" },
      { title: "American Gaming Association — responsible play", url: "https://www.americangaming.org/responsibility/responsible-play/" },
    ],
    body: `A historical Super Bowl line is useful only when its definition is clear. Different archives can record different books, times or consensus methods. One page may list an opener; another may list a closing consensus. A half-point disagreement does not automatically mean either source fabricated data—it may mean they captured different markets.

The table below uses one consistent archive for the spread and total, then pairs those values with the recorded final score. Lines are shown from the favorite's perspective. They are historical observations, not current recommendations.

## Recent Super Bowl results and archived lines

| Super Bowl | Favorite and spread | Underdog | Total | Final score | Spread result |
| --- | --- | --- | ---: | --- | --- |
| LX (2026) | Seattle -4.5 | New England | 45.5 | Seattle 29–13 | Favorite covered; under |
| LIX (2025) | Kansas City -1.5 | Philadelphia | 48.5 | Philadelphia 40–22 | Underdog covered; over |
| LVIII (2024) | San Francisco -2 | Kansas City | 47 | Kansas City 25–22 | Underdog covered; total push |
| LVII (2023) | Philadelphia -1 | Kansas City | 51 | Kansas City 38–35 | Underdog covered; over |
| LVI (2022) | Los Angeles Rams -4.5 | Cincinnati | 48.5 | Los Angeles 23–20 | Underdog covered; under |
| LV (2021) | Kansas City -3 | Tampa Bay | 55.5 | Tampa Bay 31–9 | Underdog covered; under |

The year in parentheses is the calendar year in which the Super Bowl was played. Super Bowl LX concluded the 2025 NFL season in February 2026. Super Bowl LXI will conclude the 2026 NFL season on February 14, 2027.

## Straight-up and against-the-spread are different results

Straight-up asks who won the game. Against the spread asks whether the selected side beat the archived handicap. In Super Bowl LVI, the Rams won 23–20 but did not cover a 4.5-point favorite line. Cincinnati lost the championship and still produced the underdog side of the spread result.

Super Bowl LVIII illustrates a total push. Kansas City and San Francisco combined for 47 points against the archive's total of 47. A different source that recorded 47.5 would classify the same final score as under. That is exactly why the source and number must remain attached.

## A closing line is not one universal number

Bookmakers can offer different spreads and prices at the same time. A consensus archive chooses a methodology for representing them. Historical API products instead preserve timestamped bookmaker snapshots and return observations relative to a requested time.

For reproducible analysis, store:

- event and teams
- bookmaker
- market type
- outcome
- point or total
- price
- exact capture time

Without those fields, “the closing line” is a useful shorthand but not a complete dataset.

## What the recent sample does not prove

The table contains six games. It shows that the underdog covered each of the five championships from LV through LIX, while Seattle covered as the favorite in LX. It does not prove that blindly selecting the underdog has a future advantage.

The participants, prices and matchup conditions are different every year. Selecting a trend after seeing the results also creates selection bias. A responsible historical article describes the sample; it does not turn a short run into a guaranteed system.

The same warning applies to totals. Three recent unders, two overs and one push can describe what happened without establishing what will happen in Super Bowl LXI.

## Why Super Bowl LXI has no matchup line yet

As of August 11, 2026, the 2026 regular season has not started and the conference champions are unknown. A final Super Bowl game spread cannot exist for unidentified participants. Futures markets on teams to win the championship are a different product and should not be mislabeled as the game line.

After the AFC and NFC Championship Games on January 31, 2027 determine the matchup, configured providers can publish moneyline, spread and total markets. The [Super Bowl odds page](/super-bowl/odds) will display provider-backed data when available; it will not create placeholder prices.

## Use history as context

Historical spreads help answer specific questions: what did a documented market expect, how did the final margin compare and how much did sources differ? They are also useful for testing a clearly defined model when the analyst avoids looking ahead at results.

They cannot remove uncertainty from a future game. Read them alongside the official [Super Bowl history](/super-bowl/history), current team data and an explicit methodology. If a line lacks a bookmaker or timestamp, treat it as an archive reference rather than a precision measurement.`,
  },
  {
    slug: "nfl-byes-rest-advantage-explained",
    title: "Byes, Rest and Travel: What the Schedule Actually Gives a Team",
    excerpt: "How bye weeks, extra rest days and travel distance are measured in NFL analysis — and why each is weaker evidence than commonly assumed.",
    category: "Stats Lab",
    tags: ["NFL bye week", "rest advantage", "NFL travel", "schedule analysis"],
    featured: false,
    seoTitle: "NFL Bye Week, Rest & Travel Advantage: What Data Shows",
    seoDescription: "How bye weeks, short-week Thursday games and cross-country travel affect NFL team performance and win rates according to historical data.",
    publishedAt: "2026-08-21T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — how the NFL schedule is made", url: "https://operations.nfl.com/calendar-events/nfl-schedule/making-the-schedule" },
      { title: "NFL.com — official 2026 schedule", url: "https://www.nfl.com/schedules/2026/by-team" },
      { title: "NFL Football Operations — 2026–2027 important dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
    ],
    body: `Rest and travel are the most quoted — and most misused — context factors in NFL analysis. "They're coming off a bye" and "that's a long trip west" are treated as predictions when they are only conditions. This article explains how each factor is measured, what a fair comparison looks like, and where the evidence is weaker than the confidence of the commentary.

## Byes: what the bye actually changes

Each NFL club plays 17 games across 18 weeks, so every team gets one bye. The bye's measurable effects are straightforward: an extra week of physical recovery, additional preparation time for the next opponent, and a change in the rhythm of a season. What the bye does not change is talent, coaching or a team's underlying efficiency profile.

The commonly cited "bye advantage" comes from historical win-rate differences for bye teams, especially against opponents who also played the previous week. Two cautions apply before quoting those numbers. First, the samples are drawn from seasons with different bye placements and rest structures, so the aggregate blends different situations. Second, bye advantage is not symmetric: a bye before a road game against a strong opponent is a different situation from a bye before a home game against a struggling one, and the raw historical rate does not separate those cases.

A defensible way to use bye information is as a modifier on matchup analysis, not as a standalone signal. If your model already accounts for team strength, location and injuries, the remaining bye effect is a small adjustment — not a reason to override the rest of the evaluation.

## Rest days: measure the differential, not the total

Rest analysis should compare the two teams, because both clubs played last week. The meaningful quantity is the rest differential: Team A had seven days between games while Team B had ten, or one club comes off a Thursday game into a Sunday opponent that played Monday. The differential frames who is comparatively fresher; the absolute number does not.

The 2026 schedule creates several extreme cases worth tracking. Short-week sequences after international games — the league plays in Melbourne, Rio, London, Paris, Madrid, Munich and Mexico City this season — combine travel, time-zone change and compressed recovery. Those games are exactly where a naive "road team is tired" claim fails: the home team in an international game often travels too, and kickoff body-clock time matters as much as distance.

## Travel: distance is easy, context is hard

Travel distance is the easiest number to compute and the least informative on its own. What matters is the combination of distance, direction (west-to-east travel is harder on body clocks), time-zone shift, days of adaptation and whether the team stayed on the road for consecutive games. A three-time-zone trip with a normal Sunday kickoff after a full week is a different burden from a Thursday game following the same flight.

The schedule's international stretch makes this concrete. A club flying to Munich in November faces a nine-hour shift; its opponent may arrive from a different timezone entirely. Analysts who quote only "Team X travels 4,500 miles" are reporting trivia. The measurable claim is: kickoff occurs at an unusual body-clock time for both teams, and each club's prior-week location determines who adapted more.

## How to keep these factors honest

Three practices separate careful analysis from narrative. First, always compare: rest differential, travel asymmetry and bye placement for both clubs, never one side alone. Second, separate confirmed facts from interpretation — the schedule and injury report are facts; "they'll be flat after the trip" is a hypothesis. Third, respect sample limits: a handful of international games per season is a small dataset, and conclusions drawn from it should be held loosely.

None of this makes byes, rest and travel irrelevant. It makes them context — inputs that adjust a matchup evaluation by a modest amount, rather than the headline of a prediction. When you read a claim that a bye or a flight will decide a game, check whether the analysis compared both teams and whether the effect size cited survives contact with a full-season sample. The [Superbowl.gg game center](/games) keeps schedule, rest and location data current with consistent definitions and timestamps, so those comparisons take seconds, not hours.`,
  },
  {
    slug: "nfl-injury-reports-what-doubtful-and-questionable-mean",
    title: "NFL Injury Reports Explained: DNP, Limited, Questionable and Doubtful",
    excerpt: "How the league's injury-report system works, what each designation actually tells you, and how to read reports without overreacting.",
    category: "Injuries",
    tags: ["NFL injury report", "questionable designation", "DNP", "injury analysis"],
    featured: false,
    seoTitle: "NFL Injury Designations: Questionable vs Doubtful vs Out",
    seoDescription: "What Questionable, Doubtful, Out, DNP and Limited practice designations mean on the NFL injury report and when final inactives drop.",
    publishedAt: "2026-08-21T12:30:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — injury report procedures", url: "https://operations.nfl.com/for-fans/football-safety/injury-report-policy" },
      { title: "NFL.com — official 2026 schedule", url: "https://www.nfl.com/schedules/2026/by-team" },
      { title: "NFL Football Operations — 2026–2027 important dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
    ],
    body: `Injury reports are the NFL's most misunderstood public document. They are compliance filings, not medical assessments — and reading them well means understanding what the league requires clubs to disclose, when, and what each label does and does not tell you.

## What clubs must report and when

Once the regular season begins, clubs submit practice participation reports on a schedule set by the league based on when each team plays. A club playing Sunday reports Wednesday through Friday; a Thursday team's windows compress earlier in the week. Each report classifies every player with a reportable injury as Did Not Participate (DNP), Limited Participation, or Full Participation, together with the injury itself and, later in the week, a game-status label.

The game-status labels are the ones most quoted: Questionable means the player is uncertain to play; Doubtful means unlikely (roughly a 25% historical play rate); Out means ruled out. Critical nuance: these labels describe the reporting club's assessment at the time of the report, not a medical prognosis, and clubs update them as the week progresses. A Friday Questionable can become a Sunday scratch or a full workload.

## What a designation does and does not tell you

A DNP on Wednesday is a data point about one practice. Players sit for load management, illness, personal reasons and veteran rest alongside genuine injuries. A Limited tag can mean a player is trending toward playing, is being eased back, or is being managed through a chronic issue they will play with all season. None of these distinctions is visible in the designation itself.

The informative signal is the trajectory across the week. A player who goes Limited-Limited-Full and carries no game-status label is a different situation from DNP-DNP-DNP with a Doubtful tag, even though both appear on the same report template. Single-day snapshots — especially screenshots circulating on social media — strip away exactly the context that makes the report meaningful.

## Reading reports without overreacting

Three habits keep injury analysis grounded. First, always check the practice day: a Friday report supersedes Wednesday's, and the final status report before kickoff is the only one that binds. Second, weight by role: a Questionable backup guard changes less than a Questionable starting quarterback, and depth-chart context is as important as the tag. Third, remember that opponents' reports matter too — a pass rusher's availability changes what an offensive line's bumps actually mean.

For modeling purposes, the report is an input to a distribution, not a verdict on the game. Historical play rates by designation (Questionable players have historically played in a majority of cases; Doubtful rarely) are useful priors, but they are league-wide averages that vary by position, injury type and even individual club reporting tendencies.

## Translate availability into a football effect

The final step is separating a player's chance of being active from the effect of that player on the matchup. Those are different questions. An active starter may have a restricted snap count, while a well-prepared reserve can preserve most of the original game plan. Start with role and likely replacement: identify the snaps, assignments and personnel packages that would change if the player sits. Then ask whether the opponent is equipped to attack that specific change.

This approach prevents double counting. If a quarterback's absence is already reflected in an efficiency projection, adding a second broad "injury downgrade" for the offense exaggerates the same information. It also makes uncertainty visible. Analysts can publish a base case, an active-but-limited case and an inactive case instead of pretending one forecast covers all three. When the final inactive list arrives before kickoff, update the relevant branch and leave unrelated assumptions alone. A transparent range is more useful than a confident headline built from an early-week label.

## Where the 2026 season adds context

Official regular-season injury-report procedures begin with Kickoff Weekend on September 9–14, and the league's 18-week schedule means byes, short weeks and international trips all interact with availability in ways a single report cannot capture. The live [Superbowl.gg game center](/games) carries the current schedule so a report can always be read against the right practice calendar, and our [injury report guide](/blog/nfl-injury-report-practice-game-status-explained) covers how designations map to weekly analysis in more depth.

    Treat the injury report as what it is: a standardized disclosure that tells you who practiced, how much, and what the club currently expects. Everything beyond that — how an absence reshapes a matchup, which backup changes the plan, whether a Limited star is truly trending toward playing — is analysis, and it should be labeled as such.`,
  },
  {
    slug: "super-bowl-lxi-sofi-stadium-host-city-postseason-guide",
    title: "Super Bowl LXI at SoFi Stadium: Date, Host City, Stadium Guide and Postseason Path",
    excerpt: "A factual guide to Super Bowl LXI on February 14, 2027, at SoFi Stadium in Inglewood, California, covering venue architecture, broadcast milestones and the 2026–2027 postseason path.",
    category: "Playoffs",
    tags: ["Super Bowl LXI", "2026 NFL season", "SoFi Stadium", "NFL playoffs", "Super Bowl host city"],
    featured: false,
    seoTitle: "Super Bowl LXI at SoFi Stadium: Date, TV & Playoff Path",
    seoDescription: "Guide to Super Bowl LXI on Feb 14, 2027 at SoFi Stadium: venue details, historic ABC/ESPN broadcast and the full 2026–27 NFL playoff calendar.",
    publishedAt: "2026-09-15T10:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — 2026–2027 important dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
      { title: "NFL.com — SoFi Stadium to host Super Bowl LXI in 2027", url: "https://www.nfl.com/news/sofi-stadium-to-host-super-bowl-lxi-in-2027" },
      { title: "SoFi Stadium — venue specification and history", url: "https://www.sofistadium.com/about" },
    ],
    body: `As the opening week of the 2026 NFL regular season concludes, 32 franchises embark on an 18-week journey toward the ultimate destination in American sports: Super Bowl LXI. On Sunday, February 14, 2027, the National Football League championship game returns to SoFi Stadium in Inglewood, California.

This editorial guide provides a verified, source-backed overview of Super Bowl LXI. Rather than speculating on early futures odds or projecting theoretical matchups in September, we focus on confirmed logistics: the official game date, venue specifications and architecture, Southern California's rich Super Bowl heritage, the historic television broadcast arrangement, and the structured postseason roadmap that determines the two conference champions.

## The date and kickoff: Valentine's Day 2027 at SoFi Stadium

Super Bowl LXI is scheduled for Sunday, February 14, 2027. This marks only the second time in league history that the Super Bowl falls on Valentine's Day, mirroring Super Bowl LVI held on February 13, 2022 at the very same venue. The game will conclude the 2026 NFL calendar, which began with the Hall of Fame Game in early August and the 18-week, 272-game regular season running from September 9, 2026, through January 10, 2027.

Kickoff is slated for the traditional late-afternoon Pacific window — approximately 6:30 p.m. Eastern Time (3:30 p.m. local Pacific Time). The event is officially designated by the NFL as Super Bowl LXI (the 61st edition), continuing the Roman numeral tradition established by Lamar Hunt ahead of Super Bowl V.

## SoFi Stadium: Engineering, capacity and technology

Located in Inglewood, California, SoFi Stadium sits on the former grounds of the historic Hollywood Park racetrack, anchoring a 298-acre sports and entertainment district. Developed by Los Angeles Rams owner E. Stanley Kroenke and opened in September 2020, the facility serves as the dual home venue for both the Rams of the NFC and the Los Angeles Chargers of the AFC.

SoFi Stadium is an architectural and engineering marvel designed to bridge the gap between open-air stadium dynamics and weatherproof domed environments:

- **Seating Capacity**: The stadium maintains a base seating capacity of approximately 70,240, expandable to over 100,000 patrons for mega-events including the Super Bowl, the College Football Playoff National Championship, and the 2028 Olympic Summer Games opening and closing ceremonies.
- **Translucent Canopy**: The roof structure is not a closed dome. Instead, a massive, independent canopy constructed from 302 ETFE (ethylene tetrafluoroethylene) panels covers the seating bowl, adjacent American Airlines Plaza, and the 6,000-seat YouTube Theater. The canopy admits natural daylight while filtering solar heat, and open perimeter sides permit Southern California coastal breezes to circulate naturally throughout the concourses.
- **The Infinity Screen by Samsung**: Suspended 122 feet directly over the Matrix Turf playing field, the Infinity Screen is an ovular, dual-sided video board containing 80 million pixels across 70,000 square feet of digital canvas. Weighing roughly 2.2 million pounds, it remains the largest center-hung videoboard ever built for sports.

## Southern California's Super Bowl hosting legacy

The greater Los Angeles metropolitan area occupies a foundational place in Super Bowl history. Super Bowl LXI represents the ninth Super Bowl hosted in the region:

- **Los Angeles Memorial Coliseum**: Hosted the inaugural AFL-NFL World Championship Game (Super Bowl I) on January 15, 1967 (Green Bay Packers 35, Kansas City Chiefs 10), and Super Bowl VII on January 14, 1973 (Miami Dolphins 14, Washington 7, concluding the only undefeated season in NFL history).
- **The Rose Bowl (Pasadena)**: Hosted five Super Bowls between 1977 and 1993: Super Bowl XI (Oakland Raiders over Minnesota Vikings), Super Bowl XIV (Pittsburgh Steelers over Los Angeles Rams), Super Bowl XVII (Washington over Miami Dolphins), Super Bowl XXI (New York Giants over Denver Broncos), and Super Bowl XXVII (Dallas Cowboys over Buffalo Bills).
- **SoFi Stadium (Inglewood)**: Hosted Super Bowl LVI on February 13, 2022, when the hometown Los Angeles Rams defeated the Cincinnati Bengals 23–20, led by MVP Cooper Kupp and defensive tackle Aaron Donald.

The NFL formally awarded Super Bowl LXI to SoFi Stadium and Inglewood during the league's December 2023 owners' meetings in Dallas. The award reaffirmed Southern California as one of the premier destination anchors in the league's modern hosting rotation alongside South Florida, Arizona, and New Orleans.

## Landmark television milestone: ESPN and ABC simulcast

Super Bowl LXI introduces a significant milestone in sports media. Under the 11-year NFL media rights contracts spanning from 2023 through the 2033 season, the Super Bowl broadcast rotates annually between CBS, FOX, NBC, and the Disney/ESPN family of networks.

For the first time in cable network history, ESPN will broadcast a Super Bowl. The game will air simultaneously on ABC and ESPN as a national simulcast. This represents ABC's first Super Bowl telecast in 21 years — since Super Bowl XL on February 5, 2006, in Detroit (Pittsburgh Steelers 21, Seattle Seahawks 10).

The primary broadcast booth will be anchored by Joe Buck and Pro Football Hall of Fame quarterback Troy Aikman. The veteran duo has called six Super Bowls together, and this telecast marks their first Super Bowl assignment since joining ESPN/ABC. The broadcast ecosystem will also feature Disney's alternate viewing presentations, including the popular ESPN2 "ManningCast" hosted by Super Bowl champions Peyton Manning and Eli Manning.

## The 2026–2027 postseason roadmap

No team arrives at SoFi Stadium by reputation. Under the 14-team playoff format established in 2020, seven teams from the AFC and seven from the NFC earn postseason berths through 18 weeks of regular-season action:

- **Week 18 (Regular Season Finale)**: January 9–10, 2027. All 32 clubs complete their 17th contest. Division champions (seeds 1–4) and wild-card qualifiers (seeds 5–7) are finalized via head-to-head and tiebreaker formulas.
- **Wild Card Weekend**: January 16–18, 2027. Twelve teams compete across six single-elimination games (No. 2 vs. No. 7, No. 3 vs. No. 6, and No. 4 vs. No. 5 in each conference). The No. 1 seeds in the AFC and NFC enjoy the solitary postseason bye.
- **Divisional Playoffs**: January 23–24, 2027. The top seeds return to host the lowest remaining surviving seeds in each conference.
- **Conference Championship Sunday**: January 31, 2027. The AFC and NFC Championship Games decide the two conference champions advancing to Inglewood.
- **Super Bowl Bye Week**: Early February 2027. The two competing clubs travel to Los Angeles for media days and game preparation while the league hosts the annual Pro Bowl Games.
- **Super Bowl LXI**: Sunday, February 14, 2027, at SoFi Stadium.

## Following the road to Super Bowl LXI on Superbowl.gg

During September and October, Super Bowl future odds fluctuate heavily as sportsbooks adjust to early injury disclosures, depth-chart changes, and weekly efficiency marks. However, an early line reflects bettor action and pricing sentiment rather than a certainty.

Superbowl.gg provides source-backed, data-driven tracking throughout every phase of the season:

- Monitor division standings and the wild-card race on the live [NFL standings page](/nfl/standings).
- Analyze qualification scenarios and playoff seeds through our verified [playoff picture](/nfl/playoffs) and [playoff tiebreakers guide](/blog/nfl-playoff-seeding-tiebreakers-explained).
- Review historical outcomes, point spreads, and MVP archives in our comprehensive [Super Bowl history](/super-bowl/history).
- Track market movements from licensed sportsbooks on our timestamped [Super Bowl odds page](/super-bowl/odds) once sportsbooks publish official lines.
- Review official player availability in our weekly [injury disclosures](/nfl/injuries) and follow live game results directly in the [game center](/games).

The road to Super Bowl LXI at SoFi Stadium will unfold across 284 total games. Bookmark this guide for confirmed event benchmarks, and consult our live data desks as the 2026 season progresses toward February 14, 2027.`,
  },
  {
    slug: "afc-nfc-schedule-formula-explained",
    title: "AFC vs. NFC Schedule Formula Explained: How the 17-Game Rotation Works",
    excerpt: "The mathematical formula behind the NFL's 17-game regular season, from the 4-year AFC vs. NFC rotation to 17th-game matchups and home-field alternating rules.",
    category: "Season Guide",
    tags: [
      "2026 NFL season",
      "NFL schedule",
      "schedule formula",
      "AFC vs NFC",
      "17-game schedule",
      "interconference matchups",
    ],
    featured: false,
    seoTitle: "AFC vs NFC Schedule Formula: 17-Game Rotation Explained",
    seoDescription: "How the NFL builds every team's 17-game schedule: 4-year AFC vs. NFC rotations, division pairings, 17th-game rules and home-field balance.",
    publishedAt: "2026-09-18T10:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — how the NFL schedule is made", url: "https://operations.nfl.com/calendar-events/nfl-schedule/making-the-schedule" },
      { title: "NFL.com — official schedule formula and procedures", url: "https://www.nfl.com/schedules" },
      { title: "NFL Football Operations — 2026–2027 important dates", url: "https://operations.nfl.com/calendar-events/nfl-important-dates" },
    ],
    body: `When the NFL schedule is released each spring, public attention naturally focuses on kickoff times, prime-time television windows, holiday broadcasts, and bye-week placement. But the matchups themselves—the actual 17 opponents faced by each of the league's 32 franchises—are never chosen by an ad-hoc committee or drawn out of a hat. They are determined by a standardized mathematical formula designed to balance competitive fairness, preserve historic rivalries, and guarantee regular rotation across the entire league.

Under the 17-game format established in 2021, the regular season comprises 272 games across 18 weeks. Every team plays exactly 17 games with one bye week. Of those 17 games, five are interconference contests pairing an American Football Conference (AFC) franchise with a National Football Conference (NFC) opponent.

This guide breaks down the mechanics of the NFL scheduling formula, explains the four-year AFC vs. NFC division cycle, examines the mathematics behind the 17th game, and details how cross-conference games influence playoff tiebreakers and strength-of-schedule metrics.

## The 17-game formula: Five distinct components

Every club's 17-game regular-season schedule is assembled using five rigid components:

1. **Six Division Games (6 games)**: Every team plays its three division rivals twice—once at home and once on the road. These six games form the foundation of each team's division championship pursuit.
2. **Four Intra-Conference Division Games (4 games)**: Every team plays all four clubs from another division within its own conference on a rotating three-year cycle. Two games are played at home and two on the road.
3. **Four Inter-Conference Division Games (4 games)**: Every team plays all four clubs from a division in the opposite conference on a rotating four-year cycle. Two games are played at home and two on the road.
4. **Two Intra-Conference Standings Games (2 games)**: Every team plays the clubs that finished in the same division position the prior season from the remaining two intra-conference divisions not covered in Component 2. One game is played at home and one on the road.
5. **One Inter-Conference 17th Game (1 game)**: Every team plays one cross-conference opponent from an opposing-conference division that the team is not already playing in Component 3, matched by identical prior-season divisional finish.

Across all 32 teams, this creates 272 total regular-season contests: 192 intra-conference games (96 within the AFC, 96 within the NFC) and 80 interconference clashes (40 home games hosted by each conference on a two-year alternating schedule).

## The four-year AFC vs. NFC division cycle

Before the 2002 league realignment—when the Houston Texans joined as the 32nd franchise and created eight balanced four-team divisions—cross-conference scheduling was irregular and unbalanced. Certain AFC and NFC franchises went a decade or longer without facing each other in the regular season.

The 2002 scheduling model solved this by creating a fixed, predictable four-year rotation between AFC and NFC divisions:

- **Year 1**: AFC East vs. NFC South | AFC North vs. NFC East | AFC South vs. NFC North | AFC West vs. NFC West
- **Year 2**: AFC East vs. NFC West | AFC North vs. NFC South | AFC South vs. NFC East | AFC West vs. NFC North
- **Year 3**: AFC East vs. NFC North | AFC North vs. NFC West | AFC South vs. NFC South | AFC West vs. NFC East
- **Year 4**: AFC East vs. NFC East | AFC North vs. NFC North | AFC South vs. NFC West | AFC West vs. NFC South

Because there are four divisions in each conference, this cycle repeats every four years. The mathematical implications are elegant and comprehensive:

- **Every four years**, every NFL franchise is guaranteed to play every team in the opposing conference at least once.
- **Every eight years**, every NFL franchise is guaranteed to play in the home stadium of every opposing conference team, because the home and away designations invert every time a division pairing recurs.

For example, when an AFC North team travels to an NFC East opponent's venue in a given cycle, it will host that same opponent at its own venue four years later.

## The 17th game: Mechanics of the fifth interconference matchup

In March 2021, NFL team owners approved expanding the regular season from 16 to 17 games, exercising a provision negotiated in the 2020 Collective Bargaining Agreement (CBA). To preserve competitive balance without disrupting the traditional three-year intra-conference and four-year interconference rotations, the league introduced a fifth interconference matchup.

The 17th game is governed by three strict criteria:

1. **Cross-Conference Only**: The matchup is always an AFC team versus an NFC team.
2. **Prior-Year Finish Matching**: Opponents are paired based on their exact divisional standing from the previous season (first-place vs. first-place, second-place vs. second-place, third-place vs. third-place, and fourth-place vs. fourth-place).
3. **Division Rotation**: The matchup is drawn from a division in the opposite conference that the team is not already scheduled to play under the primary four-game interconference rotation (Component 3). This pairing also rotates on a four-year cycle.

### Annual home-field rotation: 9 home games vs. 8 home games

Because 17 is an odd number, the league cannot give every team an equal number of home and away games in a single regular season. The NFL resolves this through an alternating conference model:

- **Even-Numbered Years (including 2026)**: All 16 NFC teams host the 17th game, giving each NFC club nine regular-season home games and eight road games. AFC clubs play eight home games and nine road games.
- **Odd-Numbered Years (including 2025 and 2027)**: All 16 AFC teams host the 17th game, receiving nine regular-season home games and eight road games.

To offset the regular-season disparity, the preseason schedule inverts the balance: in even years, AFC teams host two preseason home games while NFC teams host one; in odd years, NFC teams host two preseason games while AFC teams host one.

## Debunking the parity myth: 82.4% of games are common

A widespread misconception in NFL coverage is that defending division champions play a vastly different and harder schedule than cellar-dwelling teams in their division. Fans often assume that finishing first produces an entirely different set of 17 opponents.

In reality, the formula ensures that **14 of 17 opponents (82.4%) are identical for all four teams in any division**:

- All four teams play the exact same six division games (3 opponents × 2).
- All four teams play the exact same four intra-conference division opponents (Component 2).
- All four teams play the exact same four interconference division opponents (Component 3).

Only **three games out of 17 (17.6%)** vary based on where a team finished in the prior season's standings:
- The two intra-conference parity games (Component 4)
- The one interconference 17th game (Component 5)

While those three games do introduce a measurable degree of parity—forcing a first-place team to play three other first-place finishers while a fourth-place team faces three fourth-place finishers—the vast majority of a team's schedule is predetermined years in advance by rotation, not by previous-year record.

## How interconference games affect playoff tiebreakers

From a mathematical standpoint, AFC vs. NFC games carry a unique role in the postseason qualification race. Understanding how they interact with the NFL's official tiebreaking procedures prevents common misinterpretations during the season:

### 1. Zero impact on early conference tiebreakers
The primary tiebreakers used to resolve divisional and wild-card ties—head-to-head record among tied clubs, division winning percentage, common-game winning percentage, and conference winning percentage—are largely unaffected by interconference results:
- A loss to an opposing conference opponent does **not** count against a team's conference record.
- In a wild-card tie between two teams that did not play head-to-head, conference record is the second tiebreaker. A 10–7 team with a 9–3 conference mark will win the tiebreaker over a 10–7 team with an 7–5 conference mark, even if the second team went undefeated in interconference play.

### 2. High impact on Strength of Victory (SOV) and Strength of Schedule (SOS)
Where interconference matchups matter intensely is in the secondary tiebreakers:
- **Strength of Victory (SOV)**: The aggregate winning percentage of all opponents a club defeated. If an AFC team defeats quality NFC opponents who go on to win 11 or 12 games, those wins provide substantial value in SOV calculations.
- **Strength of Schedule (SOS)**: The aggregate winning percentage of all 17 opponents on a team's schedule. Interconference games represent five of a team's 17 schedule entries (29.4%), exerting significant weight if deep tiebreakers are needed.

For a detailed breakdown of all two-team and multi-team tiebreaker steps, consult our comprehensive [playoff seeding and tiebreakers guide](/blog/nfl-playoff-seeding-tiebreakers-explained).

## International games and neutral-site adjustments

The 2026 NFL schedule includes nine international games played across seven world cities: Melbourne, Rio de Janeiro, London, Paris, Madrid, Munich, and Mexico City. Several of these showcase matchups are interconference fixtures.

When an interconference game is designated as an international event, the assigned "home" team relinquishes one of its domestic home dates. For analysts and bettors, tracking these neutral-site fixtures is critical:
- In 2026, an NFC team playing as the designated home team in an international game effectively plays eight domestic home games, eight true road games, and one neutral-site game.
- Travel distance, circadian body-clock shifts, and the timing of subsequent bye weeks must be evaluated symmetrically for both clubs, as detailed in our [byes, rest, and travel analysis](/blog/nfl-byes-rest-advantage-explained).

## Tracking the schedule and standings on Superbowl.gg

Understanding the schedule formula allows readers to view the NFL regular season through an objective, structural lens rather than relying on superficial narrative. As the 2026 season moves through its 18-week schedule toward Super Bowl LXI on February 14, 2027, at SoFi Stadium, use Superbowl.gg to follow the numbers:

- Monitor weekly matchups and kickoff times in our live [game center](/games) and full [NFL schedule](/nfl/schedule).
- Follow conference and division races with live tiebreaker tracking on the [NFL standings page](/nfl/standings).
- Track playoff seeds, elimination thresholds, and wild-card qualification on the [NFL playoff picture](/nfl/playoffs).
- Review verified market movements from licensed sportsbooks on our timestamped [NFL odds](/nfl/odds) and [Super Bowl odds](/super-bowl/odds) hubs.
- Review overarching season benchmarks in our [2026 NFL season guide](/blog/2026-nfl-season-guide-schedule-playoffs-super-bowl-lxi) and our [Super Bowl LXI venue and postseason guide](/blog/super-bowl-lxi-sofi-stadium-host-city-postseason-guide).

The 272 games of the 2026 regular season are governed by mathematics, not guesswork. Superbowl.gg maintains that same standard across all live leaderboards, game previews, and editorial analysis.`,
  },
  {
    slug: "super-bowl-winners-most-championships-by-team",
    title: "Super Bowl Winners by Team: The Complete Championship History and Leaderboard",
    excerpt: "A definitive, source-backed breakdown of every Super Bowl champion by franchise, from all-time Lombardi Trophy leaderboards to dynastic eras, repeat winners and records through Super Bowl LX.",
    category: "Super Bowl History",
    tags: [
      "2026 NFL season",
      "Super Bowl winners",
      "Super Bowl history",
      "Lombardi Trophy",
      "NFL champions",
      "Super Bowl records",
      "Super Bowl LXI",
    ],
    featured: false,
    seoTitle: "Super Bowl Winners by Team: Most Championships (1967–2026)",
    seoDescription: "Complete list of Super Bowl winners by team, all-time Lombardi Trophy standings, repeat champions and dynasty records through Super Bowl LX.",
    publishedAt: "2026-09-22T10:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — Super Bowl history and records", url: "https://operations.nfl.com/gameday/super-bowl/" },
      { title: "NFL.com — official Super Bowl champions and scores", url: "https://www.nfl.com/news/super-bowl-champions-09000d5d826acbde" },
      { title: "Pro Football Hall of Fame — Super Bowl history and box scores", url: "https://www.profootballhof.com/football-history/super-bowl-history/" },
    ],
    body: `Since the Green Bay Packers defeated the Kansas City Chiefs in the inaugural AFL-NFL World Championship Game on January 15, 1967, the Super Bowl has crowned the champion of professional football. In the six decades since, the championship game has evolved from a contested merger experiment at the Los Angeles Memorial Coliseum into the most-watched annual sporting event in North America.

Through 60 editions—culminating in the Seattle Seahawks' 29–13 victory over the New England Patriots in Super Bowl LX—a total of 20 distinct franchises have hoisted the Vince Lombardi Trophy. As the 2026 NFL season moves forward toward Super Bowl LXI at SoFi Stadium in Inglewood, California, on February 14, 2027, this guide documents the complete history of Super Bowl champions: all-time franchise leaderboards, multi-title dynasties, back-to-back winners, and the statistical milestones that define football greatness.

## All-time Super Bowl championships by franchise

Winning a Super Bowl requires surviving an 18-week regular season and running a gauntlet of single-elimination playoff games. Across 60 Super Bowls, only 20 active NFL franchises have captured at least one Lombardi Trophy. Two franchises share the all-time record with six championships, while three others sit just one title behind with five.

The table below details every Super Bowl-winning franchise, their total championship count, Super Bowl appearances, win-loss record, and winning editions through Super Bowl LX.

| Franchise | Super Bowl Wins | Appearances | Record | Championship Editions |
| --- | :---: | :---: | :---: | --- |
| **New England Patriots** | 6 | 11 | 6–5 | XXXVI, XXXVIII, XXXIX, XLIX, LI, LIII |
| **Pittsburgh Steelers** | 6 | 8 | 6–2 | IX, X, XIII, XIV, XL, XLIII |
| **Dallas Cowboys** | 5 | 8 | 5–3 | VI, XII, XXVII, XXVIII, XXX |
| **San Francisco 49ers** | 5 | 8 | 5–3 | XVI, XIX, XXIII, XXIV, XXIX |
| **Kansas City Chiefs** | 4 | 6 | 4–2 | IV, LIV, LVII, LVIII |
| **Green Bay Packers** | 4 | 5 | 4–1 | I, II, XXXI, XLV |
| **New York Giants** | 4 | 5 | 4–1 | XXI, XXV, XLII, XLVI |
| **Denver Broncos** | 3 | 8 | 3–5 | XXXII, XXXIII, 50 |
| **Las Vegas / Oakland / LA Raiders** | 3 | 5 | 3–2 | XI, XV, XVIII |
| **Washington Commanders / Redskins** | 3 | 5 | 3–2 | XVII, XXII, XXVI |
| **Miami Dolphins** | 2 | 5 | 2–3 | VII, VIII |
| **Los Angeles / St. Louis Rams** | 2 | 5 | 2–3 | XXXIV, LVI |
| **Philadelphia Eagles** | 2 | 5 | 2–3 | LII, LIX |
| **Indianapolis / Baltimore Colts** | 2 | 4 | 2–2 | V, XLI |
| **Seattle Seahawks** | 2 | 4 | 2–2 | XLVIII, LX |
| **Baltimore Ravens** | 2 | 2 | 2–0 | XXXV, XLVII |
| **Tampa Bay Buccaneers** | 2 | 2 | 2–0 | XXXVII, LV |
| **Chicago Bears** | 1 | 2 | 1–1 | XX |
| **New York Jets** | 1 | 1 | 1–0 | III |
| **New Orleans Saints** | 1 | 1 | 1–0 | XLIV |

*(Note: Franchise records aggregate team history across relocations. The Raiders' three titles comprise two in Oakland and one in Los Angeles. The Rams won one title in St. Louis and one in Los Angeles. The Colts won Super Bowl V representing Baltimore and Super Bowl XLI representing Indianapolis.)*

## The six-ring standard: Pittsburgh Steelers and New England Patriots

At the peak of the all-time leaderboard sit two franchises that defined distinct eras of NFL dominance: the Pittsburgh Steelers and the New England Patriots.

### The Pittsburgh Steelers: 1970s powerhouse and 2000s resurgence
Pittsburgh became the first franchise to reach four Super Bowl victories, winning four titles in a six-year span between January 1975 and January 1980 (Super Bowls IX, X, XIII, and XIV) under Pro Football Hall of Fame head coach Chuck Noll. Anchored by the legendary "Steel Curtain" defense featuring Joe Greene, Jack Lambert, Jack Ham, and Mel Blount, paired with quarterback Terry Bradshaw and receivers Lynn Swann and John Stallworth, Pittsburgh went a perfect 4–0 in Super Bowls during the 1970s.

A quarter-century later, the Steelers added two more Lombardi Trophies under head coaches Bill Cowher and Mike Tomlin. In Super Bowl XL (February 2006 in Detroit), Pittsburgh defeated the Seattle Seahawks 21–10. Three years later in Super Bowl XLIII (February 2009 in Tampa), Ben Roethlisberger engineered a game-winning touchdown drive to Santonio Holmes to edge the Arizona Cardinals 27–23, making Pittsburgh the first franchise in NFL history to win six Super Bowls.

### The New England Patriots: Two decades of 21st-century supremacy
While Pittsburgh captured its six titles across two distinct generations, New England achieved its six championships during a single dynastic era orchestrated by head coach Bill Belichick and quarterback Tom Brady from 2001 through 2018.

New England's run began with three championships in four seasons: Super Bowl XXXVI (20–17 over the St. Louis Rams), Super Bowl XXXVIII (32–29 over the Carolina Panthers), and Super Bowl XXXIX (24–21 over the Philadelphia Eagles). A decade later, the Patriots launched a second championship wave, winning Super Bowl XLIX (28–24 over Seattle), staging the greatest comeback in Super Bowl history in Super Bowl LI (overcoming a 28–3 deficit to defeat Atlanta 34–28 in overtime), and clamping down defensively in Super Bowl LIII (a 13–3 triumph over the Los Angeles Rams). With 11 total appearances, New England has played in more Super Bowls than any other franchise.

## The five-ring tier: Dallas Cowboys and San Francisco 49ers

Just one championship behind the leaders sit the Dallas Cowboys and San Francisco 49ers, both boasting five Lombardi Trophies.

### San Francisco 49ers: Precision passing and the West Coast offense
Under head coach Bill Walsh, the 49ers transformed professional football during the 1980s with the West Coast offense. San Francisco captured four titles with Hall of Fame quarterback Joe Montana at the helm: Super Bowl XVI (26–21 over Cincinnati), Super Bowl XIX (38–16 over Miami), Super Bowl XXIII (20–16 over Cincinnati), and Super Bowl XXIV (a record-setting 55–10 rout of Denver).

In Super Bowl XXIX (January 1995), Steve Young threw a Super Bowl-record six touchdown passes in a 49–26 victory over the San Diego Chargers, giving the 49ers five titles and an unblemished 5–0 Super Bowl record through their first five appearances.

### Dallas Cowboys: Dominance across two separate decades
The Cowboys established themselves as "America's Team" under legendary head coach Tom Landry, appearing in five Super Bowls during the 1970s and winning Super Bowl VI (24–3 over Miami) and Super Bowl XII (27–10 over Denver).

In the 1990s, Dallas returned to the summit with one of the most talented rosters ever assembled. Led by the "Triplets"—quarterback Troy Aikman, running back Emmitt Smith, and wide receiver Michael Irvin—Dallas won three titles in four years: Super Bowl XXVII (52–17 over Buffalo), Super Bowl XXVIII (30–13 over Buffalo), and Super Bowl XXX (27–17 over Pittsburgh).

## The modern powerhouse: Kansas City Chiefs and the Patrick Mahomes era

The Kansas City Chiefs occupy a singular place in Super Bowl lore. After winning Super Bowl IV in January 1970 behind Hall of Fame quarterback Len Dawson and head coach Hank Stram, the franchise endured a 50-year championship drought.

That drought ended with the arrival of head coach Andy Reid and quarterback Patrick Mahomes. Kansas City captured Super Bowl LIV (31–20 over San Francisco), repeated in Super Bowl LVII (38–35 over Philadelphia), and won back-to-back titles in Super Bowl LVIII (25–22 in overtime over San Francisco). With four championships in six total appearances, Kansas City stands alongside Green Bay and the New York Giants in the four-title club, having reached five Super Bowls in a six-season span.

## The back-to-back champions: Eight repeat winners

Repeating as Super Bowl champion is widely considered the most demanding feat in American sports. Roster turnover, coaching departures, championship hangover, drafting 32nd overall, and an expanded target on the defending champion make consecutive titles extraordinarily rare.

In NFL history, exactly eight franchises have achieved back-to-back Super Bowl titles (with Pittsburgh accomplishing the feat twice):

1. **Green Bay Packers**: Super Bowl I (1967) and Super Bowl II (1968)
2. **Miami Dolphins**: Super Bowl VII (1973) and Super Bowl VIII (1974)
3. **Pittsburgh Steelers**: Super Bowl IX (1975) and Super Bowl X (1976)
4. **Pittsburgh Steelers**: Super Bowl XIII (1979) and Super Bowl XIV (1980)
5. **San Francisco 49ers**: Super Bowl XXIII (1989) and Super Bowl XXIV (1990)
6. **Dallas Cowboys**: Super Bowl XXVII (1993) and Super Bowl XXVIII (1994)
7. **Denver Broncos**: Super Bowl XXXII (1998) and Super Bowl XXXIII (1999)
8. **New England Patriots**: Super Bowl XXXVIII (2004) and Super Bowl XXXIX (2005)
9. **Kansas City Chiefs**: Super Bowl LVII (2023) and Super Bowl LVIII (2024)

### The elusive "three-peat" barrier
No team in NFL history has ever won three consecutive Super Bowls. Several dynasties reached the brink of a three-peat before falling short:
- The 1970 Green Bay Packers failed to reach the postseason following Vince Lombardi's retirement.
- The 1974 Miami Dolphins lost to Oakland in the Divisional round ("The Sea of Hands").
- The 1976 Pittsburgh Steelers lost the AFC Championship Game to Oakland after injuries sidelined running backs Franco Harris and Rocky Bleier.
- The 1980 Pittsburgh Steelers finished 9–7 and missed the playoffs.
- The 1990 San Francisco 49ers fell 15–13 to the New York Giants in the NFC Championship Game on a walk-off Matt Bahr field goal.
- The 1994 Dallas Cowboys lost 38–28 to San Francisco in the NFC Championship Game.
- The 1999 Denver Broncos slipped to 8–8 following John Elway's retirement.
- The 2005 New England Patriots were eliminated in the Divisional round by Denver.
- The 2024 Kansas City Chiefs advanced to Super Bowl LIX seeking the first three-peat in modern NFL history, but were defeated 40–22 by the Philadelphia Eagles at Caesars Superdome.

The three-peat remains the final unconquered frontier in professional football.

## Perfection and heartbreak: Super Bowl extremes

The Super Bowl record book features both pristine perfection and painful near-misses.

### Undefeated franchises in Super Bowl play
Four franchises have played in at least one Super Bowl and have never suffered a defeat:
- **Baltimore Ravens (2–0)**: Won Super Bowl XXXV (34–7 over the Giants behind Ray Lewis and a historically dominant defense) and Super Bowl XLVII (34–31 over San Francisco).
- **Tampa Bay Buccaneers (2–0)**: Won Super Bowl XXXVII (48–21 over Oakland) and Super Bowl LV (31–9 over Kansas City).
- **New York Jets (1–0)**: Won Super Bowl III (16–7 over the heavily favored Baltimore Colts, fulfilling Joe Namath's famous guarantee).
- **New Orleans Saints (1–0)**: Won Super Bowl XLIV (31–17 over Indianapolis, highlighted by Sean Payton's "Ambush" onside kick).

### The franchises seeking their first Lombardi Trophy
Of the 32 active NFL franchises, 12 have never won a Super Bowl:
- **Minnesota Vikings (0–4)**: Reached four Super Bowls between 1970 and 1977 (IV, VIII, IX, XI) but fell short in all four.
- **Buffalo Bills (0–4)**: Reached an unprecedented four consecutive Super Bowls from 1991 through 1994 (XXV, XXVI, XXVII, XXVIII), losing all four during the NFC's streak of dominance.
- **Cincinnati Bengals (0–3)**: Lost two tight fourth-quarter contests to San Francisco (XVI, XXIII) and Super Bowl LVI to the Rams.
- **Carolina Panthers (0–2)**: Lost Super Bowl XXXVIII to New England and Super Bowl 50 to Denver.
- **Atlanta Falcons (0–2)**: Lost Super Bowl XXXIII to Denver and Super Bowl LI to New England.
- **Los Angeles Chargers (0–1)**: Lost Super Bowl XXIX to San Francisco.
- **Tennessee Titans (0–1)**: Came one yard short in Super Bowl XXXIV against the Rams.
- **Arizona Cardinals (0–1)**: Lost Super Bowl XLIII in the closing seconds to Pittsburgh.

Four franchises have never appeared in a Super Bowl: the **Cleveland Browns**, **Detroit Lions**, **Houston Texans**, and **Jacksonville Jaguars**.

## Era cycles: How conference dominance has shifted

Super Bowl history is marked by pronounced cyclical shifts in power between the AFC and NFC:

- **1967–1970 (Merger Dawn)**: Green Bay dominated the first two games for the NFL before Joe Namath's Jets and Hank Stram's Chiefs proved AFL legitimacy by winning Super Bowls III and IV.
- **1971–1981 (AFC Golden Age)**: The AFC captured 11 of 13 Super Bowls during the 1970s and early 1980s, led by the Dolphins (2), Steelers (4), and Raiders (2).
- **1985–1997 (The NFC 13-Game Streak)**: Beginning with the 49ers in Super Bowl XIX and ending with the Packers in Super Bowl XXXI, NFC franchises won 13 consecutive Super Bowls. Many were blowouts: the Bears (46–10), 49ers (55–10), and Cowboys (52–17) established historic margins over AFC opponents.
- **1998–2020s (The Parity Era)**: Denver's victory in Super Bowl XXXII snapped the NFC's streak, inaugurating an era of intense competitive balance. Over the last 28 Super Bowls, the AFC has won 16 titles and the NFC 12, reflecting the equalizing effects of the NFL salary cap and free agency introduced in 1994.

## How to use Super Bowl history on Superbowl.gg

Understanding Super Bowl history provides essential perspective when evaluating current NFL action. While past championships do not determine regular-season outcomes, historical data illuminates how difficult it is to sustain elite performance, why repeat titles are so rare, and how defensive and quarterback play consistently decide championships.

On Superbowl.gg, historical records integrate directly with our live data hubs:

- **Championship Archive**: Browse every game, score, and franchise tally in our dedicated [Super Bowl winners hub](/super-bowl/winners) and detailed [Super Bowl history page](/super-bowl/history).
- **Point Spread & Betting History**: Review archived closing spreads, moneylines, and totals across past title games in our [Super Bowl results and point spread analysis](/blog/super-bowl-results-point-spread-history).
- **Super Bowl LXI Roadmap**: Track logistics, venue specifications, and postseason dates for February 14, 2027, in our [Super Bowl LXI at SoFi Stadium guide](/blog/super-bowl-lxi-sofi-stadium-host-city-postseason-guide).
- **Current Odds & Futures**: Monitor timestamped provider lines for the 2026 champion on the [Super Bowl odds page](/super-bowl/odds) and [NFL odds hub](/nfl/odds).
- **Live Season Standings**: Follow the division races and wild-card hunt leading toward the postseason on the [NFL standings page](/nfl/standings) and [playoff picture](/nfl/playoffs).

Every Lombardi Trophy tells a story of tactical execution, roster construction, and resilience under pressure. As 32 teams compete through the 2026 season for the right to play at SoFi Stadium on February 14, 2027, Superbowl.gg preserves the factual record while tracking the next chapter of championship history.`,
  },
  {
    slug: "super-bowl-mvp-winners-history-leaders",
    title: "Super Bowl MVP Winners: The Complete Award History, Multi-Time Leaders and Positional Breakdown",
    excerpt: "A comprehensive, source-backed breakdown of every Super Bowl MVP from Bart Starr to Kenneth Walker III, analyzing multi-time winners, positional voting trends, defensive milestones and the Pete Rozelle Trophy voting process.",
    category: "Super Bowl History",
    tags: [
      "2026 NFL season",
      "Super Bowl MVP",
      "Super Bowl history",
      "Pete Rozelle Trophy",
      "NFL records",
      "Super Bowl LXI",
    ],
    featured: false,
    seoTitle: "Super Bowl MVP Winners: Complete List & Leaders (1967–2026)",
    seoDescription: "Every Super Bowl MVP winner from Super Bowl I to LX, plus all-time multi-time MVP leaders, position breakdown and how the award is voted.",
    publishedAt: "2026-09-25T10:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — Super Bowl history and records", url: "https://operations.nfl.com/gameday/super-bowl/" },
      { title: "NFL.com — official Super Bowl MVPs and game recaps", url: "https://www.nfl.com/news/super-bowl-mvps" },
      { title: "Pro Football Hall of Fame — Super Bowl MVPs and records", url: "https://www.profootballhof.com/football-history/super-bowl-history/" },
    ],
    body: `While the Vince Lombardi Trophy honors the champion franchise of professional football, the Pete Rozelle Trophy honors the individual player who defines the game's ultimate stage. Awarded at the conclusion of every Super Bowl since January 1967, the Super Bowl Most Valuable Player award represents the individual pinnacle of NFL competition.

Across 60 editions of the championship game—culminating in running back Kenneth Walker III powering the Seattle Seahawks to victory in Super Bowl LX—the award has been presented 61 times. From legendary quarterbacks orchestrating game-winning two-minute drives to ferocious defenders forcing game-clinching turnovers and a return specialist turning the momentum on special teams, the Super Bowl MVP honor reflects how football games are won under maximum pressure.

As the 2026 NFL regular season advances toward Super Bowl LXI at SoFi Stadium in Inglewood, California, on February 14, 2027, this guide documents the complete history of Super Bowl MVPs: the multi-time award fraternity, the overwhelming statistical lean toward quarterbacks, the select defenders who broke through, historical voting anomalies, and the full chronology from Super Bowl I through Super Bowl LX.

## The multi-time Super Bowl MVP fraternity

Winning Super Bowl MVP once places a player in rare company; winning it multiple times is a feat accomplished by only six players in NFL history. Every multi-time recipient is a quarterback, underscoring the decisive role the position plays on championship Sunday.

The table below lists all six multiple-time Super Bowl MVP winners, their primary position, franchises, total MVP awards, and the specific editions won.

| Player | Position | Franchise(s) | Total MVPs | Super Bowl Editions |
| --- | :---: | --- | :---: | --- |
| **Tom Brady** | QB | New England Patriots (4), Tampa Bay Buccaneers (1) | 5 | XXXVI, XXXVIII, XLIX, LI, LV |
| **Joe Montana** | QB | San Francisco 49ers | 3 | XVI, XIX, XXIV |
| **Patrick Mahomes** | QB | Kansas City Chiefs | 3 | LIV, LVII, LVIII |
| **Bart Starr** | QB | Green Bay Packers | 2 | I, II |
| **Terry Bradshaw** | QB | Pittsburgh Steelers | 2 | XIII, XIV |
| **Eli Manning** | QB | New York Giants | 2 | XLII, XLVI |

### Tom Brady: The five-trophy benchmark across two franchises
Tom Brady stands alone atop Super Bowl individual accolades with five MVP awards. Remarkably, Brady captured his five awards across three distinct decades (2000s, 2010s, and 2020s) and with two different organizations:

1. **Super Bowl XXXVI (2002)**: In his second NFL season, Brady orchestrated a five-play, 53-yard drive with no timeouts remaining, setting up Adam Vinatieri's walk-off 48-yard field goal to shock the St. Louis Rams 20–17.
2. **Super Bowl XXXVIII (2004)**: Brady threw for 354 yards and three touchdowns in a 32–29 shootout against the Carolina Panthers, again executing a game-winning final drive.
3. **Super Bowl XLIX (2015)**: Facing Seattle's "Legion of Boom" defense, Brady completed 37 of 50 passes for 328 yards and four touchdowns, erasing a 10-point fourth-quarter deficit to win 28–24.
4. **Super Bowl LI (2017)**: In the greatest comeback in Super Bowl history, Brady passed for a record 466 yards and two touchdowns, leading New England from a 28–3 deficit to a 34–28 overtime triumph over Atlanta.
5. **Super Bowl LV (2021)**: In his first season with Tampa Bay, Brady completed 21 of 29 passes for 201 yards, three touchdowns, and zero interceptions in a 31–9 rout of Kansas City, becoming the only player to win Super Bowl MVP representing both the AFC and NFC.

### Joe Montana and Patrick Mahomes: Peak dynastic mastery
Before Brady's surge, Joe Montana set the gold standard for Super Bowl perfection. In four Super Bowl starts for the San Francisco 49ers, Montana never threw an interception, compiling 11 touchdowns and three MVP honors: Super Bowl XVI (26–21 over Cincinnati), Super Bowl XIX (331 passing yards, 3 passing TDs, 1 rushing TD in a 38–16 rout of Dan Marino's Dolphins), and Super Bowl XXIV (a record five touchdown passes in a 55–10 destruction of Denver).

Patrick Mahomes matched Montana's three MVP awards before his 29th birthday. Leading the Kansas City Chiefs to three championships in five seasons, Mahomes directed second-half comebacks in Super Bowl LIV (erasing a 10-point deficit against San Francisco), Super Bowl LVII (posting an 88% second-half completion rate with a sprained ankle against Philadelphia), and Super Bowl LVIII (throwing the game-winning touchdown pass to Mecole Hardman in overtime).

### The back-to-back MVP winners
Consecutive Super Bowl MVP honors are among the rarest feats in team sports. Only three players have ever won MVP in back-to-back editions:
- **Bart Starr (Super Bowls I and II)**: The Green Bay Packers quarterback inaugurated the award with 250 yards and two touchdowns against Kansas City in Super Bowl I, followed by 202 yards and a touchdown against Oakland in Super Bowl II.
- **Terry Bradshaw (Super Bowls XIII and XIV)**: Pittsburgh's Hall of Fame signal-caller unleashed vertical passing clinics, throwing for 318 yards and four touchdowns against Dallas in XIII, followed by 309 yards and two long touchdowns against the Rams in XIV.
- **Patrick Mahomes (Super Bowls LVII and LVIII)**: Mahomes rallied Kansas City to back-to-back titles over the Eagles and 49ers, matching Bradshaw and Starr as repeat MVP honorees.

### Eli Manning: The fourth-quarter giant killer
Eli Manning's two MVP trophies share a singular distinction: both came in games where the New York Giants trailed the New England Patriots in the fourth quarter. In Super Bowl XLII, Manning escaped a swarm of pass rushers to complete the iconic "Helmet Catch" to David Tyree before hitting Plaxico Burress for the game-winning touchdown with 35 seconds remaining, ending New England's bid for a 19–0 season. Four years later in Super Bowl XLVI, Manning opened the winning drive with a pinpoint 38-yard sideline strike to Mario Manningham to secure a 21–17 victory.

## Positional breakdown: Why quarterbacks dominate the ballot

Because the quarterback touches the ball on virtually every offensive play and serves as the public face of team success, the position has historically dominated award balloting. Across 60 Super Bowls, quarterbacks have claimed 34 of the 61 individual awards (55.7%).

The table below breaks down all 61 Super Bowl MVP awards by position, showing total honors, share of total awards, and the most recent recipient.

| Position | Total Awards | Percentage (of 61) | Most Recent Recipient (Game) |
| --- | :---: | :---: | --- |
| **Quarterback (QB)** | 34 | 55.7% | Jalen Hurts (LIX) |
| **Running Back (RB)** | 8 | 13.1% | Kenneth Walker III (LX) |
| **Wide Receiver (WR)** | 8 | 13.1% | Cooper Kupp (LVI) |
| **Linebacker (LB)** | 4 | 6.6% | Von Miller (50) |
| **Defensive End (DE)** | 2 | 3.3% | Richard Dent (XX) |
| **Safety (S)** | 2 | 3.3% | Dexter Jackson (XXXVII) |
| **Defensive Tackle (DT)** | 1 | 1.6% | Randy White (XII co-MVP) |
| **Cornerback (CB)** | 1 | 1.6% | Larry Brown (XXX) |
| **Kick/Punt Returner (KR/PR)** | 1 | 1.6% | Desmond Howard (XXXI) |

### Running backs: From ground-and-pound staples to Kenneth Walker III
During the NFL's first three decades, running backs frequently carried the offensive load in championship games. Miami's Larry Csonka bulldozed for 145 yards and two touchdowns in Super Bowl VIII, followed a year later by Franco Harris's 158-yard effort for Pittsburgh in Super Bowl IX. John Riggins powered Washington in Super Bowl XVII with 166 yards on 38 carries, highlighted by his iconic 43-yard fourth-and-1 touchdown run. Marcus Allen delivered a 191-yard virtuoso performance in Super Bowl XVIII, including a 74-yard reverse-field touchdown gallop.

In the 1990s, Ottis Anderson (XXV), Emmitt Smith (XXVIII), and Terrell Davis (XXXII) earned MVPs on the ground. Davis's performance in Super Bowl XXXII was especially remarkable: he rushed for 157 yards and three touchdowns despite missing nearly the entire second quarter due to a severe migraine.

Following Davis's 1998 triumph, the league shifted toward pass-heavy schemes, resulting in a 28-year running back drought. That dry spell finally ended in Super Bowl LX, when Seattle Seahawks running back Kenneth Walker III rushed for 138 yards and two touchdowns on 24 carries against New England, capturing the MVP trophy and re-establishing backfield prominence.

### Wide receivers: Explosive plays and high-volume consistency
Wide receivers share second place on the positional leaderboard with eight awards. The group features both explosive big-play specialists and high-volume possession targets:
- **Lynn Swann (Super Bowl X)**: Caught four passes for 161 yards, including acrobatic sideline circus grabs and a decisive 64-yard touchdown reception.
- **Fred Biletnikoff (Super Bowl XI)**: Caught four passes for 79 yards, three of which set up Oakland touchdowns inside the 2-yard line.
- **Jerry Rice (Super Bowl XXIII)**: Set all-time Super Bowl single-game records with 11 catches for 215 yards and one touchdown in San Francisco's 20–16 victory over Cincinnati.
- **Deion Branch (Super Bowl XXXIX)**: Tied Rice's single-game catch record with 11 receptions for 133 yards against Philadelphia.
- **Hines Ward (Super Bowl XL)**: Caught five passes for 123 yards, including a game-sealing 43-yard touchdown pass on a gadget play from Antwaan Randle El.
- **Santonio Holmes (Super Bowl XLIII)**: Caught nine passes for 131 yards, including an unforgettable 6-yard touchdown catch in the back-right corner of the end zone with 35 seconds left.
- **Julian Edelman (Super Bowl LIII)**: Accounted for more than half of New England's passing offense, hauling in 10 passes for 141 yards in a 13–3 defensive slugfest against the Rams.
- **Cooper Kupp (Super Bowl LVI)**: Capped a historic triple-crown season with eight catches for 92 yards and two touchdowns, including the game-winning 1-yard score with 1:25 remaining.

## The defensive standouts: 10 players who defied offensive dominance

Only 10 defensive players have ever won Super Bowl MVP across 60 games. Each produced a signature game plan disruption:

1. **Chuck Howley (Super Bowl V, Dallas Cowboys LB)**: Intercepted two passes and forced a fumble against Baltimore.
2. **Jake Scott (Super Bowl VII, Miami Dolphins S)**: Intercepted two passes, including a key end-zone theft, in Miami's 14–7 win over Washington to preserve the NFL's only 17–0 perfect season.
3. **Harvey Martin & Randy White (Super Bowl XII, Dallas Cowboys DE/DT)**: Martin posted two sacks and White anchored the interior as Dallas forced eight Denver turnovers.
4. **Richard Dent (Super Bowl XX, Chicago Bears DE)**: Recorded 1.5 sacks, two forced fumbles, and a pass deflection as the 1985 Bears defense held New England to seven rushing yards.
5. **Larry Brown (Super Bowl XXX, Dallas Cowboys CB)**: Intercepted two Neil O'Donnell passes in the second half, returning both inside Pittsburgh's 20-yard line to set up two game-clinching touchdowns.
6. **Ray Lewis (Super Bowl XXXV, Baltimore Ravens LB)**: Led a defense that allowed zero offensive touchdowns, recording three passes defensed and four tackles while directing Baltimore's front seven.
7. **Dexter Jackson (Super Bowl XXXVII, Tampa Bay Buccaneers S)**: Intercepted two Rich Gannon passes in the first half to build a commanding lead over Oakland.
8. **Malcolm Smith (Super Bowl XLVIII, Seattle Seahawks LB)**: Returned a Peyton Manning interception 69 yards for a touchdown, recovered a fumble, and recorded nine tackles in a 43–8 blowout of Denver's record-setting offense.
9. **Von Miller (Super Bowl 50, Denver Broncos LB)**: Terrorized Carolina with 2.5 sacks and two strip-sacks of Cam Newton, both of which led directly to Denver touchdowns in a 24–10 win.

Defensive MVPs remain extraordinary achievements. Rule changes favoring passing efficiency, pass-interference penalties, and roughing-the-passer enforcement have made it increasingly challenging for a defensive player to outshine the winning quarterback on the ballot.

## Historical anomalies: The losing-team MVP, co-MVPs and special teams

Three Super Bowl MVP awards stand as unique historical anomalies that have never been duplicated:

### Chuck Howley: The only MVP from the losing team
In Super Bowl V (January 17, 1971, at the Miami Orange Bowl), the Baltimore Colts defeated the Dallas Cowboys 16–13 on Jim O'Brien's 32-yard field goal with five seconds remaining. The matchup was plagued by 11 combined turnovers, earning it the moniker "The Blunder Bowl."

Despite the defeat, Dallas linebacker Chuck Howley's defensive dominance—two interceptions and a forced fumble—convinced the voting panel that he was the best player on the field. To this day, Howley remains the only player from the losing team to be named Super Bowl MVP. Howley famously declined to accept the trophy in the locker room, remarking that individual accolades meant nothing without the team championship.

### Randy White and Harvey Martin: The only shared award
In Super Bowl XII (January 15, 1978, at the Louisiana Superdome), the Dallas Cowboys defeated the Denver Broncos 27–10. The Cowboys' "Doomsday Defense" dismantled Denver's offense, recording four sacks, forcing four fumbles, and intercepting four passes.

Voters found it impossible to separate the contributions of defensive tackle Randy White and defensive end Harvey Martin, whose combined pass rush caused constant disruption. For the first and only time in Super Bowl history, the NFL awarded co-MVPs. Following Super Bowl XII, the league tightened its voting procedures to prevent future ties.

### Desmond Howard: The lone special-teams specialist
In Super Bowl XXXI (January 26, 1997, at the Louisiana Superdome), the Green Bay Packers led the New England Patriots 27–21 late in the third quarter after New England scored to pull within six.

On the ensuing kickoff, Desmond Howard fielded the ball at the Green Bay 1-yard line, broke through the wedge, and sprinted 99 yards untouched for a touchdown. A successful two-point conversion stretched Green Bay's lead to 35–21, extinguishing New England's momentum permanently. Howard finished the game with 154 kickoff return yards and 90 punt return yards; his 244 combined return yards remain an all-time Super Bowl record. Howard remains the only pure return specialist to capture the MVP award.

## How Super Bowl MVP voting works: Media panel, fan ballot and timing

The Super Bowl MVP award was originally administered by *SPORT* magazine from Super Bowl I through Super Bowl XXIII. In 1990, the NFL assumed full administration of the award and named the trophy the **Pete Rozelle Trophy** in honor of the commissioner who guided the league through the 1970 AFL-NFL merger and established the Super Bowl as an American cultural landmark.

### The modern voting breakdown
The recipient of the Pete Rozelle Trophy is determined through a weighted voting procedure combining accredited journalists and fans:

- **The Media Panel (80% weight)**: A selected committee of 16 professional football journalists, broadcasters, and Pro Football Writers of America (PFWA) members covers the game in person from the press box. Each panelist casts one vote for the individual they deem most valuable.
- **The Electronic Fan Ballot (20% weight)**: Beginning in the fourth quarter of the game, fans can cast votes electronically via NFL.com. The collective fan vote is tabulated and counts for four votes toward the final tally (equivalent to 20% of the overall 20-vote total).

### Balloting logistics and late-game drama
Ballots are collected during the final minutes of the fourth quarter. If the game is close, panelists frequently submit contingency selections based on the game's final outcome. In games featuring dramatic late scores—such as Santonio Holmes' toe-tap catch in Super Bowl XLIII or Malcolm Butler's goal-line interception in Super Bowl XLIX—late votes can rapidly shift the final outcome before the postgame podium presentation.

## Chronological list of Super Bowl MVPs (Super Bowl I through Super Bowl LX)

The complete historical ledger below documents every Super Bowl MVP from the inaugural contest in January 1967 through Super Bowl LX in February 2026.

| SB | Year | Winning Team | Score | Opponent | MVP | Position |
| :---: | :---: | --- | :---: | --- | --- | :---: |
| **I** | 1967 | Green Bay Packers | 35–10 | Kansas City Chiefs | Bart Starr | QB |
| **II** | 1968 | Green Bay Packers | 33–14 | Oakland Raiders | Bart Starr | QB |
| **III** | 1969 | New York Jets | 16–7 | Baltimore Colts | Joe Namath | QB |
| **IV** | 1970 | Kansas City Chiefs | 23–7 | Minnesota Vikings | Len Dawson | QB |
| **V** | 1971 | Baltimore Colts | 16–13 | Dallas Cowboys | Chuck Howley | LB |
| **VI** | 1972 | Dallas Cowboys | 24–3 | Miami Dolphins | Roger Staubach | QB |
| **VII** | 1973 | Miami Dolphins | 14–7 | Washington Redskins | Jake Scott | S |
| **VIII** | 1974 | Miami Dolphins | 24–7 | Minnesota Vikings | Larry Csonka | RB |
| **IX** | 1975 | Pittsburgh Steelers | 16–6 | Minnesota Vikings | Franco Harris | RB |
| **X** | 1976 | Pittsburgh Steelers | 21–17 | Dallas Cowboys | Lynn Swann | WR |
| **XI** | 1977 | Oakland Raiders | 32–14 | Minnesota Vikings | Fred Biletnikoff | WR |
| **XII** | 1978 | Dallas Cowboys | 27–10 | Denver Broncos | Randy White / Harvey Martin | DT / DE |
| **XIII** | 1979 | Pittsburgh Steelers | 35–31 | Dallas Cowboys | Terry Bradshaw | QB |
| **XIV** | 1980 | Pittsburgh Steelers | 31–19 | Los Angeles Rams | Terry Bradshaw | QB |
| **XV** | 1981 | Oakland Raiders | 27–10 | Philadelphia Eagles | Jim Plunkett | QB |
| **XVI** | 1982 | San Francisco 49ers | 26–21 | Cincinnati Bengals | Joe Montana | QB |
| **XVII** | 1983 | Washington Redskins | 27–17 | Miami Dolphins | John Riggins | RB |
| **XVIII** | 1984 | Los Angeles Raiders | 38–9 | Washington Redskins | Marcus Allen | RB |
| **XIX** | 1985 | San Francisco 49ers | 38–16 | Miami Dolphins | Joe Montana | QB |
| **XX** | 1986 | Chicago Bears | 46–10 | New England Patriots | Richard Dent | DE |
| **XXI** | 1987 | New York Giants | 39–20 | Denver Broncos | Phil Simms | QB |
| **XXII** | 1988 | Washington Redskins | 42–10 | Denver Broncos | Doug Williams | QB |
| **XXIII** | 1989 | San Francisco 49ers | 20–16 | Cincinnati Bengals | Jerry Rice | WR |
| **XXIV** | 1990 | San Francisco 49ers | 55–10 | Denver Broncos | Joe Montana | QB |
| **XXV** | 1991 | New York Giants | 20–19 | Buffalo Bills | Ottis Anderson | RB |
| **XXVI** | 1992 | Washington Redskins | 37–24 | Buffalo Bills | Mark Rypien | QB |
| **XXVII** | 1993 | Dallas Cowboys | 52–17 | Buffalo Bills | Troy Aikman | QB |
| **XXVIII** | 1994 | Dallas Cowboys | 30–13 | Buffalo Bills | Emmitt Smith | RB |
| **XXIX** | 1995 | San Francisco 49ers | 49–26 | San Diego Chargers | Steve Young | QB |
| **XXX** | 1996 | Dallas Cowboys | 27–17 | Pittsburgh Steelers | Larry Brown | CB |
| **XXXI** | 1997 | Green Bay Packers | 35–21 | New England Patriots | Desmond Howard | KR/PR |
| **XXXII** | 1998 | Denver Broncos | 31–24 | Green Bay Packers | Terrell Davis | RB |
| **XXXIII** | 1999 | Denver Broncos | 34–19 | Atlanta Falcons | John Elway | QB |
| **XXXIV** | 2000 | St. Louis Rams | 23–16 | Tennessee Titans | Kurt Warner | QB |
| **XXXV** | 2001 | Baltimore Ravens | 34–7 | New York Giants | Ray Lewis | LB |
| **XXXVI** | 2002 | New England Patriots | 20–17 | St. Louis Rams | Tom Brady | QB |
| **XXXVII** | 2003 | Tampa Bay Buccaneers | 48–21 | Oakland Raiders | Dexter Jackson | S |
| **XXXVIII** | 2004 | New England Patriots | 32–29 | Carolina Panthers | Tom Brady | QB |
| **XXXIX** | 2005 | New England Patriots | 24–21 | Philadelphia Eagles | Deion Branch | WR |
| **XL** | 2006 | Pittsburgh Steelers | 21–10 | Seattle Seahawks | Hines Ward | WR |
| **XLI** | 2007 | Indianapolis Colts | 29–17 | Chicago Bears | Peyton Manning | QB |
| **XLII** | 2008 | New York Giants | 17–14 | New England Patriots | Eli Manning | QB |
| **XLIII** | 2009 | Pittsburgh Steelers | 27–23 | Arizona Cardinals | Santonio Holmes | WR |
| **XLIV** | 2010 | New Orleans Saints | 31–17 | Indianapolis Colts | Drew Brees | QB |
| **XLV** | 2011 | Green Bay Packers | 31–25 | Pittsburgh Steelers | Aaron Rodgers | QB |
| **XLVI** | 2012 | New York Giants | 21–17 | New England Patriots | Eli Manning | QB |
| **XLVII** | 2013 | Baltimore Ravens | 34–31 | San Francisco 49ers | Joe Flacco | QB |
| **XLVIII** | 2014 | Seattle Seahawks | 43–8 | Denver Broncos | Malcolm Smith | LB |
| **XLIX** | 2015 | New England Patriots | 28–24 | Seattle Seahawks | Tom Brady | QB |
| **50** | 2016 | Denver Broncos | 24–10 | Carolina Panthers | Von Miller | LB |
| **LI** | 2017 | New England Patriots | 34–28 | Atlanta Falcons | Tom Brady | QB |
| **LII** | 2018 | Philadelphia Eagles | 41–33 | New England Patriots | Nick Foles | QB |
| **LIII** | 2019 | New England Patriots | 13–3 | Los Angeles Rams | Julian Edelman | WR |
| **LIV** | 2020 | Kansas City Chiefs | 31–20 | San Francisco 49ers | Patrick Mahomes | QB |
| **LV** | 2021 | Tampa Bay Buccaneers | 31–9 | Kansas City Chiefs | Tom Brady | QB |
| **LVI** | 2022 | Los Angeles Rams | 23–20 | Cincinnati Bengals | Cooper Kupp | WR |
| **LVII** | 2023 | Kansas City Chiefs | 38–35 | Philadelphia Eagles | Patrick Mahomes | QB |
| **LVIII** | 2024 | Kansas City Chiefs | 25–22 | San Francisco 49ers | Patrick Mahomes | QB |
| **LIX** | 2025 | Philadelphia Eagles | 40–22 | Kansas City Chiefs | Jalen Hurts | QB |
| **LX** | 2026 | Seattle Seahawks | 29–13 | New England Patriots | Kenneth Walker III | RB |

## How to explore Super Bowl MVP data on Superbowl.gg

The Super Bowl MVP record book provides essential context for evaluating postseason performances and championship legacies. While regular-season stats measure endurance over 18 weeks, the Pete Rozelle Trophy measures performance under the most intense scrutiny in American athletics.

On Superbowl.gg, historical MVP data is integrated directly across our live database hubs:

- **Dedicated Super Bowl MVP Hub**: Explore every award winner and all-time leaderboard rankings on our canonical [Super Bowl MVPs page](/super-bowl/mvp).
- **Super Bowl History & Winners**: Review all 60 game results, franchise championship tallies, and box score summaries in our [Super Bowl winners hub](/super-bowl/winners) and comprehensive [Super Bowl history page](/super-bowl/history).
- **All-Time Super Bowl Records**: Compare scoring records, margins of victory, and individual milestones on the [Super Bowl records page](/super-bowl/records).
- **Franchise Championships Analysis**: Read our detailed breakdown of championship dynasties and multi-title franchises in [Super Bowl Winners by Team](/blog/super-bowl-winners-most-championships-by-team).
- **Super Bowl LXI Host & Postseason Path**: Track dates, venue specifications, and playoff milestones for February 14, 2027, at SoFi Stadium in our [Super Bowl LXI guide](/blog/super-bowl-lxi-sofi-stadium-host-city-postseason-guide).
- **Live Season Tracking**: Follow current division races and wild-card seeding toward the 2026–2027 playoffs on the [NFL standings page](/nfl/standings) and the live [playoff picture](/nfl/playoffs).
- **Verified Odds & Predictions**: Monitor timestamped provider lines for the next champion on the [Super Bowl odds page](/super-bowl/odds) and test game forecasts in the [Super Bowl predictions hub](/super-bowl/predictions).

As 32 franchises contest the 2026 regular season for the opportunity to lift the Lombardi Trophy in Southern California, Superbowl.gg preserves the verifiable history of the players who rose to meet football's greatest moment.`,
  },
  {
    slug: "2026-nfl-bye-week-schedule-team-calendar-guide",
    title: "2026 NFL Bye Week Schedule: All 32 Teams and Weekly Lookup",
    excerpt: "A source-linked 2026 bye calendar for every NFL team, with a practical checklist for roster planning and comparing rest intervals without guessing.",
    category: "Season Guide",
    tags: ["NFL bye weeks", "2026 NFL schedule", "bye week schedule", "schedule analysis"],
    featured: false,
    seoTitle: "2026 NFL Bye Week Schedule: All 32 Teams & Weekly Lookup",
    seoDescription: "Find every NFL team's 2026 bye week (Weeks 5–14) in one fast lookup table — plus how to plan fantasy rosters and schedule spots.",
    // Use the actual first seed/publication time, not the local draft time.
    publishedAt: null,
    sourceLinks: [
      {
            "title": "NFL.com — 2026 Week 5 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-5"
      },
      {
            "title": "NFL.com — 2026 Week 6 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-6"
      },
      {
            "title": "NFL.com — 2026 Week 7 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-7"
      },
      {
            "title": "NFL.com — 2026 Week 8 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-8"
      },
      {
            "title": "NFL.com — 2026 Week 9 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-9"
      },
      {
            "title": "NFL.com — 2026 Week 10 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-10"
      },
      {
            "title": "NFL.com — 2026 Week 11 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-11"
      },
      {
            "title": "NFL.com — 2026 Week 12 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-12"
      },
      {
            "title": "NFL.com — 2026 Week 13 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-13"
      },
      {
            "title": "NFL.com — 2026 Week 14 schedule (accessed 2026-10-03)",
            "url": "https://www.nfl.com/schedules/2026/by-week/week-14"
      }
],
    body: `Facts last checked: 2026-10-03.

This article provides a season-specific reference for all 32 team bye weeks throughout the 2026 regular season. Unlike the general kickoff listings on [NFL schedule](/nfl/schedule) or the broader rest dynamics explained in [our rest-advantage explainer](/blog/nfl-byes-rest-advantage-explained), this lookup delivers a straightforward, transcribed schedule reference. The table is a manual reference, not a live score or roster feed. Confirm the linked league schedule before acting on a later change. For general franchise rosters and club profiles, see [NFL team directory](/nfl/teams).

During the 2026 campaign, official byes run from Week 5 through Week 14. To prevent confusion arising from differing local time zones or holiday game scheduling, this reference omits calendar date spans and organizes all information strictly by official competition week.

## 2026 Team Bye Schedule by Week

The chronological table below details the official bye weeks across the league. Each row links its week label directly to the official league schedule source for that period. Use your browser's find function to locate a team; the week label opens the source used for that row.

| Week | Teams on Bye |
| :--- | :--- |
| [Week 5](https://www.nfl.com/schedules/2026/by-week/week-5) | Carolina Panthers, Kansas City Chiefs |
| [Week 6](https://www.nfl.com/schedules/2026/by-week/week-6) | Cincinnati Bengals, Detroit Lions, Miami Dolphins, Minnesota Vikings |
| [Week 7](https://www.nfl.com/schedules/2026/by-week/week-7) | Buffalo Bills, Jacksonville Jaguars, Los Angeles Chargers, Washington Commanders |
| [Week 8](https://www.nfl.com/schedules/2026/by-week/week-8) | Houston Texans, New Orleans Saints, New York Giants, San Francisco 49ers |
| [Week 9](https://www.nfl.com/schedules/2026/by-week/week-9) | Pittsburgh Steelers, Tennessee Titans |
| [Week 10](https://www.nfl.com/schedules/2026/by-week/week-10) | Chicago Bears, Denver Broncos, Philadelphia Eagles, Tampa Bay Buccaneers |
| [Week 11](https://www.nfl.com/schedules/2026/by-week/week-11) | Atlanta Falcons, Cleveland Browns, Green Bay Packers, Los Angeles Rams, New England Patriots, Seattle Seahawks |
| [Week 12](https://www.nfl.com/schedules/2026/by-week/week-12) | None |
| [Week 13](https://www.nfl.com/schedules/2026/by-week/week-13) | Baltimore Ravens, Indianapolis Colts, Las Vegas Raiders, New York Jets |
| [Week 14](https://www.nfl.com/schedules/2026/by-week/week-14) | Arizona Cardinals, Dallas Cowboys |

## Recommended Workflow for Schedule and Roster Planning

The following operating procedure is a recommended workflow for fantasy managers, researchers, and roster analysts. These guidelines describe structured verification habits rather than empirical performance claims or guaranteed competitive advantages.

### 1. Confirm League Parameters, Season Year, and Active Scoring Period
Before submitting waiver claims, proposing trades, or locking in starting lineups, identify your platform's specific league settings, the 2026 season context, and the active weekly scoring window. As the initial bye slate commences at [Week 5 game page](/nfl/week/5), multiple rosters will be missing regular contributors simultaneously. Confirm your league's exact transaction deadlines and scoring calendar to prevent submitting moves intended for subsequent weeks.

### 2. Distinguish Scheduled Inaction from Provider Data Feed Gaps
Never assume that a missing game listing within a mobile app or fantasy interface proves that a club is on an official bye. Treat a blank weekly matchup as unresolved until you check the league schedule; do not interpret missing provider data as proof of a bye.

### 3. Calculate Rest Differentials by Comparing Actual Kickoff Timestamps
When evaluating rest disparities between opposing squads, calendar day counts are often imprecise. Kickoffs can occur across Thursday, Sunday afternoon, Sunday night, or Monday evening windows. For a reproducible schedule comparison, subtract the previous kickoff timestamp from the next kickoff for each club, using one time zone and the same convention on both sides. A kickoff-to-kickoff interval is not an exact measure of recovery time.

### 4. Separate Rest Status from Injury and Roster Designations
A bye week provides an operational break from the regular schedule, but analysts must not assume that rest guarantees physical recovery, improved health, or victorious outcomes. Player health statuses should always be monitored through dedicated roster updates. Check the [injury board](/nfl/injuries) and its source/freshness disclosures independently; do not presume players return at full strength after an idle week.

### 5. Evaluate Team Records by Games Played Rather than Raw Win Counts
Because bye allocations are staggered across a ten-week window, competing franchises frequently hold an unequal number of completed games. Ranking clubs solely by raw win totals creates an uneven comparison. When assessing division or conference positioning on [NFL standings](/nfl/standings), compare records by winning percentage and total games played rather than unadjusted win sums.

### 6. Record Next Scheduled Contests and Save Verified Timestamps
When planning forward, open the schedule for upcoming matchups on [game centers](/games). Record each club's next confirmed game, note the scheduled kickoff timestamp and time zone, and bookmark the verified source. Keep the source and check time with your notes so you can recheck the same matchup if its kickoff changes.

### 7. Review Host Platform Rules and Maintain Realistic Expectations
Each fantasy hosting platform establishes unique regulations regarding roster locks, injured reserve placement, bench limits, and emergency waiver additions during bye weeks. Review your platform’s operational handbook directly. In all cases, remember that schedule tracking and rest calculations are operational tools that do not promise or guarantee winning roster outcomes or wagering success.

## Illustration: Hypothetical Rest Differential Calculation (Not a Measured Result)

To evaluate rest gaps accurately without relying on vague calendar-day assumptions, analysts should apply precise timestamp arithmetic. The example below serves as an explicit hypothetical illustration of this calculation method; it does not present empirical findings, statistical advantages, recovery metrics, or wagering advice.

Suppose two fictional clubs are scheduled to meet on **October 25, 2026 at 17:00 UTC**. These timestamps are illustrative, not actual NFL fixtures:

- **Club Alpha:** Previous kickoff October 15 at 17:00 UTC; interval to the next kickoff: **240 hours**.
- **Club Beta:** Previous kickoff October 18 at 17:00 UTC; interval: **168 hours**.
- **Difference:** 240 − 168 = **72 hours**.

Use both prior games and the upcoming fixture in the calculation. Label whether you measure from kickoff or from the final whistle; do not mix the two conventions. A rest differential is a scheduling input, not a prediction of stamina, player availability or the result. For the broader analytical limits, use the linked rest explainer rather than treating this calendar as a betting model.`,
  },
  ...expansionSeedArticles,
  ...expansionSeedArticlesV2,
  ...dailySeedArticlesPart1,
  ...dailySeedArticlesPart2,
  ...dailySeedArticlesPart3,
  ...featureSeedArticles,
];
