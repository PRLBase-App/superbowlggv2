import type { EditorialSeedArticle } from "./blog-seed";

/**
 * Ten evergreen, source-backed NFL & Super Bowl SEO guides added December 2026.
 * Every article separates verified rules/math from interpretation, links primary
 * sources, and connects readers to Superbowl.gg's live data pages and free tools.
 */
export const expansionSeedArticles: EditorialSeedArticle[] = [
  {
    slug: "how-super-bowl-squares-work-rules-odds-payouts",
    title: "How Super Bowl Squares Work: Rules, Payout Splits & Best Numbers",
    excerpt: "A complete guide to running a 10x10 Super Bowl Squares board: setup rules, randomizing digits, quarter-by-quarter payouts, overtime rules and digit probabilities.",
    category: "Super Bowl Guide",
    tags: ["Super Bowl Squares", "Super Bowl party games", "Super Bowl LXI", "NFL scoring math"],
    featured: true,
    seoTitle: "How Super Bowl Squares Work: Rules, Odds & Payouts",
    seoDescription: "Learn how Super Bowl Squares work, how to randomize the 10x10 grid, common payout structures, overtime rules and why digits 0, 7 and 3 hit most often.",
    publishedAt: "2026-12-04T02:45:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — Official Playing Rules (Scoring Values)", url: "https://operations.nfl.com/the-rules/nfl-rulebook/" },
      { title: "NFL.com — Super Bowl History & Box Scores", url: "https://www.nfl.com/super-bowl/history" },
      { title: "Superbowl.gg — Interactive Super Bowl Squares Grid", url: "https://superbowl.gg/super-bowl/squares" },
    ],
    body: `Super Bowl Squares is the most popular group game for championship Sunday because anyone can play without following point spreads, rosters or playbooks. Every participant picks one or more boxes on a 10-by-10 grid, and winners are determined strictly by the last digit of each team's score at the end of every quarter.

You can generate, randomize, print or share a live board directly with our free [Super Bowl Squares tool](/super-bowl/squares). This guide walks through the standard rules, payout conventions, overtime handling and the underlying scoring math that explains why some numbers are dramatically more valuable than others.

## How the 10x10 grid is set up

A standard board contains **100 squares** arranged in 10 rows and 10 columns. One conference champion (the AFC team) is assigned to the horizontal axis across the top, and the other conference champion (the NFC team) is assigned to the vertical axis along the left side.

1. **Fill all 100 boxes first:** Participants write their names or initials inside open squares before any numbers are drawn. Keeping digits hidden until the grid is full ensures every square starts with equal fairness.
2. **Randomize digits 0 through 9 on each axis:** Once every box is claimed, draw the digits 0 through 9 randomly for the AFC row and separately draw 0 through 9 randomly for the NFC column. Each square now corresponds to one unique pair of last digits (for example, AFC **7** and NFC **0**).
3. **Lock and publish the grid before kickoff:** Share a photo or link of the completed board so every participant can verify their coordinates before the opening drive begins.

If your group has fewer than 100 entries, the cleanest options are allowing multiple squares per person, playing a 50-square board where each box receives two digits on one axis, or donating any unclaimed winning square to a charity or rolling it into the final-score pool—just declare the rule before drawing numbers.

## How winners are determined each quarter

At the end of the 1st quarter, halftime (2nd quarter), the 3rd quarter and the final score, look only at the **last digit** of each team's score.

- If the AFC team leads **14–10** at halftime, the winning coordinates are **AFC 4** and **NFC 0**.
- If the NFC team wins **27–24** at the final whistle, the winning coordinates are **AFC 4** and **NFC 7**.
- **Overtime rule:** Always decide before kickoff whether the fourth payout goes to the **End of 4th Quarter** or the **Final Score including Overtime**. Most modern boards pay the **Final Score** (so overtime counts toward the final payout, not the end of regulation) because overtime finishes dramatically and avoids paying twice for a tied regulation score.

## Standard payout structures

Organizers usually structure the pool so every quarter keeps viewers engaged while saving the largest share for the championship finish. The table below illustrates three widely used percentage splits (works equally well for free bragging-rights points or office pools):

| Payout Format | 1st Quarter | Halftime (Q2) | 3rd Quarter | Final Score | Best For |
| --- | ---: | ---: | ---: | ---: | --- |
| Classic weighted | 10% | 20% | 20% | 50% | Most parties; builds drama into Q4 |
| Balanced build | 15% | 25% | 15% | 45% | Extra reward for halftime & finish |
| Equal quarters | 25% | 25% | 25% | 25% | Casual groups where every quarter matters equally |
| Score-change variant | Paid on every score change | — | — | Remainder at final | High-action boards with frequent small payouts |

Another popular twist is **reverse digits** (for example, paying 80% of a quarter's share to the exact coordinate AFC 7 / NFC 4 and 20% to the flipped coordinate AFC 4 / NFC 7). Whatever format you pick, write it in the header of the board before kickoff.

## Why some digits hit far more often than others

Because NFL scores accumulate primarily in **7-point touchdowns** (6 + extra point) and **3-point field goals**, the last digits 0 through 9 are nowhere near equally likely. Even after the NFL moved extra points back to the 15-yard line in 2015—which increased missed extra points and two-point conversions—scoring clusters heavily around a handful of endings.

| Digit Tier | Digits | Why They Occur |
| --- | --- | --- |
| Prime tier | **0, 7, 3** | Zero starts every game (0–0) and repeats at 10, 20, 30; 7 is a single TD; 3 is a single FG (plus 13, 17, 23, 27). |
| Solid tier | **4, 1, 6** | Two TDs = 14; three TDs = 21; missed PAT or two FGs = 6; TD + two FGs + FG = 16. |
| Low tier | **8, 9, 2, 5** | Typically require safeties (2), two-point conversions (8), missed PATs or unusual combinations of three or more field goals. |

At the end of the **1st quarter**, 0–0, 7–0, 3–0 and 7–7 are disproportionately common, making **0**, **7** and **3** especially powerful early. By the **Final Score**, scores spread across more combinations, which modestly lifts digits like **4**, **1**, **6** and **8**, though **0**, **7** and **3** remain the top tier overall.

## Pairing squares with free Super Bowl party games

Squares pair naturally with a game-day prop checklist because squares require no football decisions while prop sheets let guests predict touchdowns, turnovers and broadcast moments. Build your grid on our [Super Bowl Squares generator](/super-bowl/squares), print matching checklists from our [Super Bowl Prop Bets Sheet](/super-bowl/prop-bets) and follow live championship pricing on [Super Bowl LXI odds](/super-bowl/odds). Always confirm local laws before collecting money for any pool, or run your group for free prizes and bragging rights.`,
  },
  {
    slug: "nfl-overtime-rules-regular-season-vs-playoffs",
    title: "NFL Overtime Rules Explained: Regular Season, Playoffs & Super Bowl",
    excerpt: "How NFL overtime works under current Rule 16: guaranteed possessions for both teams, the 10-minute regular-season clock, ties and unlimited postseason periods.",
    category: "NFL Rules",
    tags: ["NFL overtime rules", "NFL playoffs", "Super Bowl overtime", "NFL rulebook"],
    featured: true,
    seoTitle: "NFL Overtime Rules: Regular Season vs. Playoffs Explained",
    seoDescription: "Exact NFL overtime rules for regular season and playoffs: how both teams get a possession, when a game can end early, 10-minute vs 15-minute clocks and ties.",
    publishedAt: "2026-12-04T02:40:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — NFL Overtime Rules", url: "https://operations.nfl.com/the-rules/nfl-overtime-rules/" },
      { title: "NFL Football Operations — Official Playing Rules (Rule 16)", url: "https://operations.nfl.com/the-rules/nfl-rulebook/" },
      { title: "Superbowl.gg — Live NFL Scores & Playoff Hub", url: "https://superbowl.gg/nfl/playoffs" },
    ],
    body: `NFL overtime rules have evolved significantly over the past decade, moving away from pure sudden death toward a format that gives both offenses a fair chance to decide tied games. Under current NFL Rule 16, **both teams are guaranteed the opportunity to possess the ball in overtime** during both the regular season and the postseason, even if the team that receives the opening kickoff scores a touchdown.

Still, critical differences remain between a Week 6 Sunday afternoon game and a January playoff elimination game—especially regarding clock length, ties and fourth-down strategy.

## How overtime begins: the coin toss and choices

If regulation ends in a tie, the referee conducts a fresh coin toss after a brief intermission. The visiting team captain calls the toss. The winner of the coin toss chooses one of two options:

1. **Kick or receive** the opening overtime kickoff, or
2. **Select which goal line to defend** (usually only chosen in extreme wind conditions).

The loser of the toss receives the remaining option. Under the guaranteed-possession rule, winning the coin toss is no longer an automatic choice to receive: coaches frequently weigh receiving first (to secure the **third possession** if both teams match scores) against kicking off first (to know **exactly how many points** are required—and whether four downs or a two-point conversion are needed—on their own drive).

## Regular season vs. postseason overtime at a glance

| Rule Element | Regular Season Overtime | Postseason & Super Bowl Overtime |
| --- | --- | --- |
| Period length | Single **10-minute** period | **15-minute** periods |
| Both teams guaranteed a possession? | Yes (unless clock expires or safety/defensive TD occurs) | Yes—play continues into another period if needed |
| Can the game end in a tie? | **Yes**, if still tied when 10:00 expires | **No**—extra periods continue until a winner is decided |
| Opening-drive touchdown | Does **not** end the game; opponent gets a chance to match or win | Does **not** end the game; opponent gets a chance to match or win |
| After both teams possess | Next score wins (sudden death) | Next score wins (sudden death) |
| Coach challenges | Not permitted; all reviews initiated by replay official | Not permitted; all reviews initiated by replay official |

## The three ways overtime can end before the second team touches the ball

Even though both offenses are promised an opportunity to possess the football, Rule 16 contains three strict exceptions where the second offense never takes the field:

- **Defensive or special-teams touchdown:** If the kicking team intercepts a pass or recovers a fumble on the opening drive and returns it for a touchdown, the game ends immediately.
- **Safety on the opening possession:** If the receiving team is tackled in its own end zone for a safety during the first possession, the kicking team wins immediately.
- **Regular-season clock expiration:** Because regular-season overtime is capped at one 10-minute period, a prolonged opening drive that eats the entire clock can end the game as soon as time expires. If the receiving team scores a field goal or touchdown with zero seconds left, it wins; if it fails to score before 0:00, the game ends in a tie. In the postseason, the 15-minute period clock simply rolls over to a second overtime period so the trailing team still completes its guaranteed possession.

## What happens once both teams have had the ball

After both clubs have had an opportunity to possess the ball:

- If one team holds the lead (for example, Team A scored a touchdown and extra point for 7, while Team B answered with a field goal for 3, or Team A kicked a field goal and Team B turned it over on downs), **the leading team wins immediately**.
- If Team A scored a touchdown (7) and Team B answered with a touchdown plus a **successful two-point conversion (8)**, Team B wins on the spot without giving the ball back.
- If the score remains tied (0–0, 3–3, 7–7, or 8–8), play shifts to **sudden death**: the very next score of any kind—field goal, safety or touchdown—wins the game immediately.

## How overtime impacts standings, totals and markets

In the regular season, a tie counts as **half a win and half a loss** in [NFL standings](/nfl/standings), which can dramatically separate two clubs in tight Wild Card races without triggering head-to-head tiebreakers.

For market and odds readers, overtime also carries major settlement rules:
- **Spreads, moneylines and Over/Under totals** at standard sportsbooks and prediction markets normally **include overtime** unless a market explicitly states "regulation only" or "3-way (including tie)."
- **Game totals** can jump rapidly when a low-scoring 17–17 contest produces an extra 6 to 14 points in overtime.
- **Regular-season ties** typically grade standard two-way moneylines as a **push/refund** at sportsbooks, whereas binary prediction markets resolve strictly according to their written contract wording.

Always check official live game states on our [NFL scoreboard](/nfl/scores), track playoff seeding implications on the [NFL Playoffs hub](/nfl/playoffs) and review exact market settlement rules before trading any close fourth-quarter matchup.`,
  },
  {
    slug: "how-to-read-nfl-odds-american-decimal-implied-probability",
    title: "How to Read NFL Odds: American, Decimal & Implied Probability Guide",
    excerpt: "Learn how minus and plus American odds work, how to convert odds into implied probability, how sportsbook vig compares to prediction markets and what breakeven rates mean.",
    category: "Odds Education",
    tags: ["NFL odds", "American odds", "implied probability", "odds calculator", "sportsbook vig"],
    featured: true,
    seoTitle: "How to Read NFL Odds: American, Decimal & Implied Probability",
    seoDescription: "Understand NFL American odds (-110, +150), decimal odds, implied probability formulas, vig/overround and how Polymarket cent prices compare.",
    publishedAt: "2026-12-04T02:35:00.000Z",
    sourceLinks: [
      { title: "The Odds API — Odds Formats & Documentation", url: "https://the-odds-api.com/liveapi/guides/v4/" },
      { title: "DraftKings — Sportsbook Odds Glossary", url: "https://sportsbook.draftkings.com/help/glossary" },
      { title: "Polymarket — Prices & Order Book Basics", url: "https://docs.polymarket.com/" },
      { title: "Superbowl.gg — Free NFL Odds Calculator", url: "https://superbowl.gg/nfl/odds-calculator" },
    ],
    body: `Every NFL line—whether it appears as **-110** on a sportsbook board, **1.91** in decimal format or **52¢** on a prediction market—is simply a different way of quoting price and implied win probability. Learning to translate between formats takes two minutes and prevents costly misreadings when comparing prices across platforms.

You can test any matchup price instantly with our free [NFL Odds & Implied Probability Calculator](/nfl/odds-calculator). Below is the complete math behind every format you will encounter during the NFL season.

## American odds: minus (-) favorites vs. plus (+) underdogs

American odds revolve around the number **$100**:

- **Negative odds (favorites, e.g., -150):** Shows how much you must stake to win **$100 in profit**. At **-150**, risking $150 wins $100 in profit (total return $250). Risking $15 wins $10 in profit.
- **Positive odds (underdogs, e.g., +130):** Shows how much **profit** you win on a **$100 stake**. At **+130**, risking $100 wins $130 in profit (total return $230). Risking $10 wins $13 in profit.
- **Standard spread pricing (-110):** Most point spreads and game totals open at **-110** on both sides, meaning you risk $110 to profit $100 (or $11 to profit $10).

## Converting American odds to implied probability

Implied probability tells you the **breakeven win rate** required for a bet to break even over the long run—ignoring promotions or extra fees.

- **For negative American odds:** \`Implied Probability = |Odds| / (|Odds| + 100)\`
  - Example (**-110**): \`110 / (110 + 100) = 52.38%\`
  - Example (**-200**): \`200 / (200 + 100) = 66.67%\`
- **For positive American odds:** \`Implied Probability = 100 / (Odds + 100)\`
  - Example (**+150**): \`100 / (150 + 100) = 40.00%\`
  - Example (**+300**): \`100 / (300 + 100) = 25.00%\`

## Quick conversion reference table

| American Odds | Decimal Odds | Implied Probability | Prediction Market Share | Profit on $100 Stake |
| ---: | ---: | ---: | ---: | ---: |
| -400 | 1.25 | 80.00% | 80¢ | $25.00 |
| -200 | 1.50 | 66.67% | 67¢ | $50.00 |
| -150 | 1.67 | 60.00% | 60¢ | $66.67 |
| -110 | 1.91 | 52.38% | 52.4¢ | $90.91 |
| +100 (Even) | 2.00 | 50.00% | 50¢ | $100.00 |
| +150 | 2.50 | 40.00% | 40¢ | $150.00 |
| +250 | 3.50 | 28.57% | 28.6¢ | $250.00 |
| +500 | 6.00 | 16.67% | 16.7¢ | $500.00 |

Notice how cleanly **Decimal odds** work: your total payout (stake + profit) is simply \`Stake × Decimal Odds\`, and implied probability is \`1 / Decimal Odds\`.

## Understanding vig (juice / overround)

Add the implied probabilities of both sides of a standard **-110 / -110** NFL point spread:

\`52.38% + 52.38% = 104.76%\`

That extra **4.76%** above 100% is the **overround** (commonly called the **vig** or **juice**). It is how a sportsbook builds its margin into both sides of the market. Because of that margin, picking winners 50% of the time at -110 produces a gradual loss—you need to win **52.38%** of -110 wagers just to break even.

Removing the vig ("no-vig fair odds") divides each side's implied probability by the total sum (for example, on a **-140 / +120** moneyline, implied probabilities are \`58.33%\` and \`45.45%\`, summing to \`103.78%\`; normalizing gives fair probabilities of **56.2%** and **43.8%**).

## How prediction market prices (cents) compare

On binary prediction markets such as Polymarket, winning shares settle at **$1.00** and losing shares settle at **$0.00**. A share quoted at **60¢** implies a **60.0%** probability before exchange/builder fees—roughly equivalent to **-150** in American odds or **1.67** in decimal odds.

Two practical differences still matter when comparing a prediction market to a sportsbook:
1. **Bid-ask spread and order-book depth:** The displayed midpoint sits between the highest buyer (bid) and lowest seller (ask). Buying immediately crosses to the ask, and large orders can walk up the order book.
2. **Explicit fees vs. embedded vig:** Sportsbooks embed their margin inside the odds, whereas prediction-market order books may charge explicit taker or builder fees disclosed at quote time.

## Worked example: comparing two quotes on the same matchup

Suppose Sportsbook A lists a road underdog at **+135** while Prediction Market B shows the same team trading at **41¢** on the ask (with an estimated 1% taker/builder fee).

- At **+135**, a $100 stake returns **$235.00** total (**$135.00** profit), corresponding to an implied probability of \`100 / 235 = 42.55%\`.
- At **41¢** plus roughly 1% fees (effective all-in price near **41.4¢**), a $100 outlay purchases roughly **241.5 shares**, returning **$241.50** if the underdog wins (**$141.50** profit)—equivalent to approximately **+141** American odds.
- Conversely, if the prediction-market ask is **45¢** (with a wide spread in a thin market) while a licensed sportsbook hangs **+135**, the sportsbook offers the materially stronger net payout.

Running that side-by-side conversion takes ten seconds and replaces guesswork with exact numbers. Always compare the **all-in price** after spread and fees. Plug any line into our [NFL Odds Calculator](/nfl/odds-calculator), browse live provider markets on [NFL Odds](/nfl/odds) and [Super Bowl LXI Odds](/super-bowl/odds), and review our [responsible gaming resources](/responsible-gaming) before risking real money.`,
  },
  {
    slug: "nfl-key-numbers-spread-betting-3-7-10-explained",
    title: "NFL Key Numbers Explained: Why 3, 7 and 10 Dominate Point Spreads",
    excerpt: "Why 3 and 7 decide nearly a quarter of all NFL games, how the 2015 extra-point rule shifted margin frequencies, and when half-point hooks actually matter.",
    category: "Odds Education",
    tags: ["NFL key numbers", "NFL point spread", "spread math", "buying half points"],
    featured: false,
    seoTitle: "NFL Key Numbers Explained: Why 3, 7 & 10 Matter Most",
    seoDescription: "Explore post-2015 NFL margin-of-victory frequencies for 3, 7, 6, 10 and 14 points, push mechanics and why crossing 3 costs far more than other half-points.",
    publishedAt: "2026-12-04T02:30:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations — 2015 Extra Point Rule Change", url: "https://operations.nfl.com/the-rules/evolution-of-the-nfl-rules/" },
      { title: "Pro-Football-Reference — NFL Game Scores & Margins", url: "https://www.pro-football-reference.com/" },
      { title: "Superbowl.gg — NFL Spread vs. Moneyline Guide", url: "https://superbowl.gg/blog/nfl-spread-vs-moneyline-explained" },
    ],
    body: `In basketball, scores move in increments of 1, 2 and 3 points so frequently that final margins form a relatively smooth bell curve. Football is completely different. Because NFL offenses score almost exclusively in **3-point field goals** and **7-point touchdowns**, final margins spike dramatically at specific integers known as **key numbers**.

Understanding key numbers explains why sportsbooks charge noticeably different prices for **-2.5** versus **-3.5**, why a single half-point move around **3** can equal a full two-point move around **12**, and how pushes work on whole-number spreads.

## Post-2015 NFL margin-of-victory distribution

In 2015, the NFL moved the line of scrimmage for extra-point kicks back from the 2-yard line to the 15-yard line (turning a routine 20-yard chip shot into a 33-yard attempt). Extra-point conversion rates dropped from over 99% to roughly 94%–95%, while analytics-minded coaches also increased two-point conversion attempts.

Across thousands of regular-season and postseason games played since that 2015 rule change, five margins still account for roughly **40% of all NFL finishes**:

| Final Margin | Approximate Share (Post-2015) | Primary Football Driver |
| ---: | ---: | --- |
| **3 points** | ~14.8%–15.0% | Game-winning or separating field goal |
| **7 points** | ~8.7%–9.0% | Single converted touchdown margin |
| **6 points** | ~6.9% | Touchdown with missed PAT, two FGs, or walk-off OT touchdown |
| **14 points** | ~5.2% | Two converted touchdowns |
| **10 points** | ~4.8%–5.0% | Converted touchdown plus one field goal |

By contrast, margins like **5**, **9**, **12** or **15** occur only roughly 1% to 2.5% of the time each. That uneven distribution means **not all half-points have equal value**.

## Why 3 is the single most valuable number on the board

Nearly **1 in 7 NFL games** finishes with a margin of exactly 3 points. Consider the difference between backing a favorite at **-2.5**, **-3** or **-3.5**:

- At **-2.5**, a 23–20 win is a **full win**.
- At **-3**, a 23–20 win is a **push** (stake refunded).
- At **-3.5**, a 23–20 win is a **full loss**.

Because so many close matchups settle on a late field goal, moving from **-3.5 to -2.5** flips roughly 10% of games closing near a field goal from a loss to a win. That is why sportsbooks often adjust the **vig** before moving a line off 3—posting **-3 (-120)** or **+3 (-105)** instead of jumping straight from -3 to -3.5.

## Secondary key numbers: 7, 6, 4 and 10

After 3, the next tier of meaningful numbers includes:

- **7 (the #2 key number):** Still lands in almost 9% of games, making **-6.5 vs. -7.5** the second-largest half-point jump on the NFL board.
- **6 (strengthened since 2015):** Missed extra points and games decided by two field goals pushed 6 close to 7% of all outcomes.
- **4 and 10:** A 4-point lead forces a trailing team to score a touchdown instead of settling for a field goal, while 10 represents the classic two-score gap (TD + FG).
- **14:** Still relevant on lopsided favorites, though far less dense than 3 or 7.

## Whole numbers vs. hooks (.5) and buying points

A spread ending in **.5** is called a **hook** because it eliminates the possibility of a push. A whole-number spread (**-3**, **-7**) allows a push when the final margin lands squarely on the number.

Many recreational bettors are tempted to "buy a half-point" (paying extra vig, such as moving from -3 -110 to -2.5 -130). Mathematically, buying half-points **off dead numbers** (like moving from -5.5 to -5 or from -8.5 to -8) is almost always poor value because the extra vig costs far more than the ~1%–2% frequency of landing on that number. Even around **3** and **7**, sportsbooks deliberately price half-point purchases steeply—so line-shopping across multiple providers for a better base number is generally far cleaner than paying inflated alternate-line juice.

## How late-game coaching decisions reinforce key numbers

Modern NFL fourth-down analytics and two-point conversion charts also explain why **3**, **6**, **7** and **8** remain central:

- **Down 14 points late:** Analytics-driven coaches increasingly attempt a **two-point conversion** after scoring their first touchdown to cut the deficit to 6 instead of 7—giving them a chance to win in regulation with a second touchdown and extra point rather than merely tying. That increases the frequency of **6-point** and **8-point** endings when the two-point try fails or succeeds.
- **Tied inside two minutes:** Offenses burn the opponent's timeouts and kneel into a chip-shot field goal as time expires, generating a steady stream of **3-point** final margins every Sunday.
- **Leading by 10 vs. leading by 7:** A 10-point fourth-quarter cushion forces two separate scoring possessions, shifting trailing teams into hurry-up passing mode and protecting that two-score separation.

Check how different prices shift your breakeven rate in our [NFL Odds Calculator](/nfl/odds-calculator), read our companion guide on [NFL Spread vs. Moneyline](/blog/nfl-spread-vs-moneyline-explained), and view live weekly spreads on [NFL Odds](/nfl/odds).`,
  },
  {
    slug: "nfl-over-under-totals-betting-explained-weather-pace",
    title: "NFL Over/Under Totals Explained: Weather, Pace, Domes & Overtime",
    excerpt: "How NFL game totals work, why wind affects totals more than cold alone, how offensive pace and red-zone conversion drive scoring, and how overtime settles totals.",
    category: "Odds Education",
    tags: ["NFL Over Under", "NFL totals", "NFL weather", "NFL pace", "odds education"],
    featured: false,
    seoTitle: "NFL Over/Under Totals Explained: Weather, Pace & Rules",
    seoDescription: "Understand NFL Over/Under totals: push rules, overtime scoring, wind vs cold weather effects, indoor domes, offensive pace and team totals.",
    publishedAt: "2026-12-04T02:25:00.000Z",
    sourceLinks: [
      { title: "DraftKings — Over/Under Totals Glossary", url: "https://sportsbook.draftkings.com/help/glossary" },
      { title: "NFL Football Operations — Official Playing Rules (Overtime)", url: "https://operations.nfl.com/the-rules/nfl-overtime-rules/" },
      { title: "Superbowl.gg — Live NFL Odds & Weather-Relevant Schedule", url: "https://superbowl.gg/nfl/odds" },
    ],
    body: `An NFL Over/Under—also called a **game total**—tracks the **combined points scored by both teams**, regardless of which side wins the game. If a game total is set at **45.5**, a 27–20 final (47 combined points) goes **Over**, while a 24–17 final (41 combined points) stays **Under**.

Totals attract heavy analytical interest because they focus on **scoring environment**—offensive pace, efficiency, red-zone execution, stadium type and weather—rather than picking a winner.

## Core rules: hooks, pushes and overtime

- **Half-point totals (e.g., 44.5):** Eliminate ties. Forty-five or more combined points is Over; 44 or fewer is Under.
- **Whole-number totals (e.g., 45):** If the combined score lands on exactly 45 (such as 24–21), standard sportsbook totals settle as a **push** and return the original stake.
- **Overtime counts:** Standard NFL full-game totals include all points scored in overtime. A 20–20 regulation tie against a 43.5 total looks headed Under until a single overtime touchdown pushes the final combined score to 46.
- **Team totals vs. game totals:** A **team total** isolates only one offense (for example, Home Team Over/Under 24.5 points), removing the opponent's scoring variance from the equation—though opponent pace and defensive turnovers still indirectly affect possession count.

## Weather: why wind matters far more than temperature

Late-season November, December and January NFL games in cities like Buffalo, Chicago, Green Bay, Cleveland and Kansas City routinely trigger big moves in game totals. However, weather factors do not affect football equally:

| Weather Condition | Impact on NFL Scoring | Primary Mechanism |
| --- | --- | --- |
| **Sustained wind (15+ mph)** | **High** (strongest downward pressure) | Disrupts deep passing accuracy, shrinks field-goal range and forces shorter, clock-draining rushing drives. |
| **Heavy rain or snow** | **Moderate to High** | Hurts ball security and footing; can depress passing efficiency while occasionally creating short-field turnover TDs. |
| **Dry freezing cold (under 32°F, calm wind)** | **Low to Moderate** | Much smaller scoring drop than casual observers assume when footing is dry and wind stays calm. |
| **Indoor dome / closed roof** | **Neutral / Clean baseline** | Eliminates wind and precipitation; kicking accuracy and passing timing stay predictable. |

Two practical rules prevent overreacting to forecasts: first, **check stadium roofs** (retractable roofs in places like Dallas, Atlanta, Houston, Arizona and Indianapolis can close for bad weather); second, remember that **weather is already priced into closing totals** once reliable forecasts arrive 24 to 48 hours before kickoff.

## Pace, play volume and red-zone conversion

Scoring is the product of **how many possessions** a game has multiplied by **points per possession**. Two teams with modest yards per play can still push a game Over if both operate fast no-huddle offenses that generate 130+ combined plays. Conversely, two run-heavy teams that chew 35+ seconds per snap can turn a high-efficiency game into an Under simply because each side only gets eight or nine drives.

Key statistical drivers to check on our [NFL stats hub](/nfl/stats):
1. **Seconds per play (neutral game script):** Measures natural tempo when the score is within one possession.
2. **Red-zone touchdown percentage:** Turning red-zone trips into 7 points instead of 3-point field goals swings totals faster than midfield yardage.
3. **Explosive play rate vs. turnover luck:** Interceptions and fumbles cut drives short—unless they produce defensive pick-sixes or start offenses inside the 20-yard line, which can unexpectedly spike a total Over.
4. **Key offensive line and cornerback injuries:** Check verified club practice and game-status designations on the [NFL injury report](/nfl/injuries) rather than relying on rumors.

## Key numbers in NFL totals

Just like spreads cluster around 3 and 7, NFL game totals cluster subtly around common multi-touchdown sums such as **37**, **41**, **44**, **47** and **51** (combinations of 7s and 3s like 24–20 = 44 or 27–20 = 47). While total key numbers are flatter than spread key numbers (3 and 7), comparing **44.5 vs. 43.5** still matters over large samples.

## Pre-kickoff checklist for reading an NFL total

Before forming an opinion on any Over/Under line, walk through five quick verification steps rather than relying on last week's box score:

1. **Confirm venue & roof status:** Verify whether the game is indoors, under a closed retractable roof or outdoors in an open-air stadium.
2. **Check wind gusts near kickoff, not three days out:** Forecasts shift rapidly; sustained crosswinds above 15 mph matter far more than a chilly dry afternoon.
3. **Compare both teams' neutral pace:** One slow, run-heavy club can drag down an otherwise explosive opponent's snap count if it sustains 12-play drives.
4. **Separate red-zone luck from yardage:** An offense that settled for four field goals last week may look low-scoring on paper even though it moved the ball efficiently between the 20s.
5. **Confirm inactive lists 90 minutes before kickoff:** Missing starting tackles, top cornerbacks or starting kickers can alter fourth-down aggressiveness and red-zone conversion immediately.

Compare live totals across this week's matchups on [NFL Odds](/nfl/odds), calculate implied probabilities in the [NFL Odds Calculator](/nfl/odds-calculator), and keep every wager within clear personal limits using our [responsible gaming guide](/responsible-gaming).`,
  },
  {
    slug: "nfl-player-props-super-bowl-prop-bets-explained",
    title: "NFL Player Props & Super Bowl Prop Bets Explained: Rules & Settlement",
    excerpt: "How NFL player props, Anytime Touchdown scorer rules, yardage markets and Super Bowl novelty prop sheets are graded, plus key usage metrics to check first.",
    category: "Odds Education",
    tags: ["NFL player props", "Super Bowl prop bets", "Anytime TD scorer", "Super Bowl party sheet"],
    featured: false,
    seoTitle: "NFL Player Props & Super Bowl Prop Bets: Complete Guide",
    seoDescription: "Understand NFL player props, Anytime Touchdown scorer rules (passing TDs excluded), rushing/receiving stats, injury rules and free Super Bowl prop sheets.",
    publishedAt: "2026-12-04T02:20:00.000Z",
    sourceLinks: [
      { title: "DraftKings — Football House Rules & Prop Settlement", url: "https://sportsbook.draftkings.com/help/sport-rules/football" },
      { title: "NFL.com — Official NFL Statistical Guide", url: "https://www.nfl.com/stats/" },
      { title: "Superbowl.gg — Printable Super Bowl Prop Bets Sheet", url: "https://superbowl.gg/super-bowl/prop-bets" },
    ],
    body: `Proposition markets—universally known as **props**—focus on individual player performances, team milestones or specific game events rather than the final point spread. During the regular season, player props center on passing yards, rushing yards, receptions and touchdowns. During championship week, the menu expands into hundreds of game props and party novelty questions.

If you are hosting a watch party, you can customize and print a free game-day checklist with our [Super Bowl Prop Bets Sheet](/super-bowl/prop-bets). If you are researching regulated sportsbook or pick'em props, knowing the exact statistical settlement rules below prevents the most common grading surprises.

## Three categories of NFL props

| Category | Examples | Where Offered |
| --- | --- | --- |
| **Player performance props** | QB passing yards Over/Under 255.5, RB rushing attempts, WR receptions, Anytime TD scorer | Licensed US sportsbooks & DFS pick'em apps |
| **Team & game props** | First team to score, longest touchdown yardage, will there be overtime?, total field goals | Sportsbooks & select prediction markets |
| **Novelty & broadcast props** | Coin toss (Heads/Tails), national anthem duration, Gatorade color, halftime opening song | Free party sheets; regulated availability varies strictly by state |

## Critical settlement rule: Anytime Touchdown Scorer

The single most misunderstood rule in NFL props is **Anytime Touchdown Scorer**:

- **A quarterback throwing a touchdown pass does NOT win a QB Anytime Touchdown prop.**
- To cash an Anytime Touchdown Scorer prop, the named player must **physically carry or catch the ball in the end zone** (rushing touchdown, receiving touchdown, punt/kick return touchdown or fumble recovery in the end zone).
- **Quarterback Passing Touchdowns** are always listed as a separate market (for example, *Passing TDs Over/Under 1.5*).
- **Defensive / Special Teams Touchdowns** generally count for the listed D/ST unit, though individual defensive players are occasionally priced separately.

## How official NFL stat rules affect yardage props

All major sportsbooks and DFS pick'em platforms grade player props strictly off **official NFL play-by-play box scores** (and any post-game stat corrections finalized before settlement cutoffs):

- **Passing yards vs. sack yards:** In the NFL, sack yardage is deducted from **team net passing yards**, **NOT** from the quarterback's individual passing yards total. A quarterback with 260 passing yards who takes 3 sacks for -25 yards still finishes with **260 individual passing yards**.
- **Rushing yards and kneel-downs:** Quarterback scrambles and end-of-game victory-formation kneel-downs count as **individual rushing attempts and rushing yards**. Three kneel-downs at the end of a win can subtract 3 to 5 yards from a quarterback's rushing total.
- **Receiving yards & backward passes:** A backward lateral behind the line of scrimmage is officially scored as a **rushing play**, not a reception—even if a wide receiver catches it.
- **Participation / Void rules:** At most licensed books, if a listed player is ruled **inactive** or takes **zero snaps**, single-player props are voided and refunded. However, if a player enters for **even one snap** and leaves injured on the opening series, standard house rules typically grade the prop as **action** (though select operators offer separate early-exit injury protection terms—check your operator's house rules).

## Usage metrics that matter before evaluating a player prop

Raw season averages hide weekly role changes. Before evaluating any player's stat projection on our [NFL players directory](/nfl/players) or [NFL stats hub](/nfl/stats), check four underlying inputs:

1. **Snap share & route participation:** A wide receiver running routes on 92% of dropbacks has a much higher floor than a rotational specialist at 55%.
2. **Target share & red-zone touches:** Inside the 10-yard line, coaches lean heavily on specific goal-line backs and primary red-zone targets.
3. **Confirmed injury report designations:** Check official club practice and game-status updates on [NFL Injuries](/nfl/injuries). An absent starting cornerback or injured offensive tackle can completely shift passing volume.
4. **Implied game script:** Compare the point spread and total on [NFL Odds](/nfl/odds). Teams favored by double digits often shift toward rushing attempts in the fourth quarter, whereas big underdogs throw more frequently while trailing.

## Why Super Bowl novelty props are ideal for watch parties

Outside regulated sportsbooks, Super Bowl novelty prop sheets turn a four-hour broadcast into an interactive group contest where casual fans have just as much fun as hardcore stat trackers. A well-balanced party sheet mixes **four quick blocks**:

- **Pre-game & broadcast questions (3–5 picks):** Coin toss (Heads/Tails), team winning the toss, and whether the opening kickoff results in a touchback.
- **First-half milestones (4–5 picks):** First scoring play (TD vs. field goal/safety), first turnover type and halftime leader.
- **Skill-player benchmarks (5–6 picks):** Quarterback passing yardage milestones, leading receiver and whether a non-quarterback throws a pass.
- **Final-whistle & MVP tiebreaker (2–3 picks):** Winning margin range, Super Bowl MVP position (QB vs. non-QB) and exact combined total points as a tiebreaker.

Assign 1 point per standard question and 2 points for harder milestones, collect cards before kickoff, and grade directly off the live box score. Build your free party prop card on [Super Bowl Prop Bets](/super-bowl/prop-bets), combine it with [Super Bowl Squares](/super-bowl/squares) and review our [responsible gaming guide](/responsible-gaming) before placing real-money player props.`,
  },
  {
    slug: "nfl-prediction-markets-explained-order-books-probabilities-settlement",
    title: "NFL Prediction Markets Explained: Order Books, Shares & Settlement",
    excerpt: "How binary NFL prediction markets work: $0–$1 outcome shares, bid-ask spreads, Fill-or-Kill execution, early exits, self-custodial wallets and regional compliance.",
    category: "Odds Education",
    tags: ["NFL prediction markets", "Polymarket", "event contracts", "order books", "crypto trading"],
    featured: true,
    seoTitle: "NFL Prediction Markets Explained: Shares, Order Books & Rules",
    seoDescription: "Learn how NFL prediction markets price games from 1¢ to 99¢, how order books and slippage work, early position exits and geographic compliance rules.",
    publishedAt: "2026-12-04T02:15:00.000Z",
    sourceLinks: [
      { title: "Polymarket — Documentation & Order Book Mechanics", url: "https://docs.polymarket.com/" },
      { title: "Polymarket — Trading Fees & Builder Program", url: "https://docs.polymarket.com/trading/fees" },
      { title: "Polymarket — Geographic Restrictions Policy", url: "https://docs.polymarket.com/api-reference/geoblock" },
      { title: "Superbowl.gg — Polymarket vs Kalshi vs DraftKings Comparison", url: "https://superbowl.gg/blog/polymarket-vs-kalshi-vs-draftkings-nfl" },
    ],
    body: `Prediction markets approach NFL games very differently from traditional sportsbooks. Instead of betting against a bookmaker that sets house odds, participants trade **binary outcome shares** directly on an open **order book** where prices move continuously between **1¢ ($0.01)** and **99¢ ($0.99)**.

Because every winning share resolves to exactly **$1.00** and every losing share resolves to **$0.00**, the share price doubles as a live, crowd-priced probability estimate.

## How binary outcome shares work

Suppose an NFL matchup lists **Team A at 60¢** and **Team B at 40¢**:

- Buying **100 shares of Team A at 60¢** costs **$60.00** (plus any disclosed exchange or builder fees).
- If Team A wins, those 100 shares settle at **$100.00**, returning **$40.00 in gross profit** (equivalent to roughly **-150** American odds).
- If Team A loses, those shares settle at **$0.00**, losing the $60.00 stake.
- Unlike a traditional locked sportsbook ticket, **you do not have to wait for the final whistle**: if Team A takes a 14-point halftime lead and shares rise to **82¢**, you can sell your shares on the order book for ~$82.00 (subject to available buyer liquidity) to lock in gains or trim risk early.

## Order books: midpoint vs. bid, ask and slippage

One of the biggest mistakes newcomers make on prediction markets is treating the headline **midpoint price** as a guaranteed execution price. Every order book has two sides:

| Term | Meaning | Why It Matters |
| --- | --- | --- |
| **Best Bid** | Highest price another trader is willing to pay right now | What you receive if you sell immediately |
| **Best Ask** | Lowest price another trader is willing to sell at right now | What you pay if you buy immediately |
| **Midpoint** | Halfway between best bid and best ask | Useful indicative probability, not an executable fill |
| **Bid-Ask Spread** | Gap between best ask and best bid | Tight (1¢–2¢) in liquid NFL games; wider in thin futures |
| **Slippage** | Price movement when an order consumes multiple book levels | Capped by limit prices or Fill-or-Kill (FOK) bounds |

On Superbowl.gg's non-custodial Polymarket interface, every quote requests fresh CLOB order-book depth, bounds slippage at **0.5%**, executes as **Fill-or-Kill (FOK)** so partial fills at worse prices cannot sneak through, and displays the **maximum loss and maximum fee upper bound** before your wallet signs.

## Self-custodial wallets and settlement rails

Onchain prediction markets such as Polymarket operate on Polygon using USD-pegged collateral. Rather than wiring funds to a website operator's bank account, traders authenticate with a **self-custodial wallet** (either an existing wallet like MetaMask/Coinbase Wallet or an embedded EOA wallet created via email or Google sign-in):

- **Superbowl.gg never holds your private keys or funds.** Every order and withdrawal requires an explicit cryptographic signature from your wallet.
- Deposits from major networks (Ethereum, Base, Arbitrum, Polygon, Solana, Bitcoin or Tron) are converted via Polymarket's bridge into Polygon collateral inside your own Deposit Wallet on the [Funds setup page](/funds).
- Settlement happens automatically once official game resolution is finalized according to the market's published rules.

## Geographic availability and compliance

Prediction-market access is strictly governed by jurisdiction:

- **Polymarket** restricts new positions in several countries—including the **United States, Germany, France, the United Kingdom, Singapore, Australia and others**—and blocks restricted Canadian provinces (Ontario, Quebec, Alberta, British Columbia). Never use VPNs or workarounds to bypass geographic rules.
- **Licensed US alternatives:** Visitors in the United States cannot place Polymarket orders on Superbowl.gg; instead, Superbowl.gg surfaces geo-filtered licensed US sportsbooks, fantasy pick'em apps and CFTC-regulated prediction markets alongside free Pick'em games.

## Key risks to understand before trading event contracts

Even though binary shares look simpler than traditional odds boards, traders face four concrete risks that should never be overlooked:

1. **Full loss of capital:** Every losing outcome share expires at **$0.00**. A 75¢ favorite still loses roughly one out of every four times in well-calibrated markets.
2. **Thin liquidity during live swings:** Immediately after a touchdown, turnover or injury, market makers widen spreads or temporarily pull quotes. Trying to exit early during a chaotic drive can produce worse fills than expected.
3. **Contract resolution rules:** Always read the exact market wording—including how postponed games, overtime or cancellations are resolved—because an exchange's written resolution criteria override casual assumptions.
4. **Wallet and network responsibility:** With self-custodial wallets, you control your account directly. Always verify destination addresses and supported networks when depositing or withdrawing, because confirmed blockchain transfers cannot be reversed.

Explore live championship and playoff probabilities on [Super Bowl LXI Odds](/super-bowl/odds) and the [NFL Playoff Picture](/nfl/playoffs), compare platforms in our [Polymarket vs Kalshi vs DraftKings guide](/blog/polymarket-vs-kalshi-vs-draftkings-nfl), and always follow our [responsible gaming principles](/responsible-gaming).`,
  },
  {
    slug: "nfl-parlays-same-game-parlays-teasers-math-explained",
    title: "NFL Parlays, Same-Game Parlays & Teasers: The Real Math Explained",
    excerpt: "How multi-leg NFL parlays calculate payouts, why house edge compounds with every leg added, how Same-Game Parlays price correlation and how 6-point teasers work.",
    category: "Odds Education",
    tags: ["NFL parlays", "Same Game Parlay", "NFL teasers", "Wong teasers", "odds math"],
    featured: false,
    seoTitle: "NFL Parlays, Same-Game Parlays & Teasers: The Math Explained",
    seoDescription: "Understand NFL parlay payout math, compounding sportsbook vig across 2 to 8 legs, Same-Game Parlay correlation pricing and 6-point teaser strategy.",
    publishedAt: "2026-12-04T02:10:00.000Z",
    sourceLinks: [
      { title: "DraftKings — Parlays, Same Game Parlays & Teasers Glossary", url: "https://sportsbook.draftkings.com/help/glossary" },
      { title: "American Gaming Association — Responsible Play Guide", url: "https://www.americangaming.org/responsibility/responsible-play/" },
      { title: "Superbowl.gg — Free NFL Odds Calculator", url: "https://superbowl.gg/nfl/odds-calculator" },
    ],
    body: `Parlays and Same-Game Parlays (SGPs) are the fastest-growing bet types in modern NFL coverage because a modest $10 stake can advertise a multi-hundred-dollar payout. Yet understanding the underlying multiplication math reveals why parlays carry a dramatically steeper house edge than single straight wagers—and why **teasers** follow completely different mathematical rules.

## How standard parlay payouts are calculated

A standard parlay links two or more independent wagers into a single ticket. **Every single leg must win** (if one leg pushes, standard house rules usually drop that leg and recalculate the remaining legs at lower odds; if one leg loses, the entire ticket loses).

Payouts multiply the **decimal odds** of each leg together. At standard **-110** pricing (decimal odds \`1.9091\`, true 50/50 win probability per leg on a coin flip):

| Parlay Size (All -110 Legs) | True 50/50 Fair Odds | Typical Sportsbook Payout | Fair Implied Win Rate | Theoretical House Edge |
| --- | ---: | ---: | ---: | ---: |
| 1-leg straight bet | +100 (2.00) | -110 (1.91) | 50.00% | **4.55%** |
| 2-leg parlay | +300 (4.00) | +264 (3.64) | 25.00% | **8.89%** |
| 3-leg parlay | +700 (8.00) | +596 (6.96) | 12.50% | **13.03%** |
| 4-leg parlay | +1500 (16.00) | +1228 (13.28) | 6.25% | **16.98%** |
| 6-leg parlay | +6300 (64.00) | +4741 (48.41) | 1.56% | **24.36%** |
| 8-leg parlay | +25500 (256.00) | +17552 (176.52) | 0.39% | **31.05%** |

Look closely at the rightmost column: **sportsbook vig compounds exponentially with each added leg.** On a single -110 spread, the theoretical hold on 50/50 outcomes is about 4.55%. By the time you stack six legs, the built-in hold rises past 24%, and on an eight-leg lottery ticket it surpasses 31%.

## Same-Game Parlays (SGPs) and correlation pricing

A **Same-Game Parlay** combines multiple legs from the **same NFL contest**—for example, *Quarterback Over 275.5 Passing Yards + Top Wide Receiver Over 85.5 Receiving Yards + Game Over 48.5*.

Because those three outcomes are **positively correlated** (when a quarterback throws for 300+ yards, his top receiver is much more likely to go over his yardage line and the game is more likely to go Over), sportsbooks do **not** simply multiply the standalone decimal prices together. Instead, automated SGP pricing engines run correlation models that reduce the combined payout—and typically apply a higher built-in hold (often 15% to 30%+) than single-game markets.

That does not make SGPs illegal or rigged; it simply means you should treat SGPs as **high-variance entertainment**, keep stakes small and avoid assuming that a correlated three-leg SGP gives away "free" payout multipliers.

## How NFL teasers work—and why key numbers decide everything

A **teaser** is a special type of parlay where you **shift the point spread in your favor** on every leg (most commonly by **6, 6.5 or 7 points**) in exchange for a lower payout (typically **-120** or **-110** on a two-team 6-point teaser).

In football, teasers live or die by the [NFL key numbers](/blog/nfl-key-numbers-spread-betting-3-7-10-explained) **3** and **7**:

- **Classic "Wong-style" teaser structure:** Named after author Stanford Wong, disciplined teaser math targets two-team, 6-point teasers that cross **both 3 and 7 simultaneously**:
  - Moving a favorite from **-7.5, -8 or -8.5** down to **-1.5, -2 or -2.5** (passing through 7, 6, 4 and 3).
  - Moving an underdog from **+1.5, +2 or +2.5** up to **+7.5, +8 or +8.5** (passing through 3, 4, 6 and 7).
- **Poor teaser moves:** Teasing across **zero** (e.g., moving a -2.5 favorite to +3.5 wastes points across 0, 1 and 2, which rarely decide NFL games) or teasing high totals where 6 points cover far less probability mass than 6 points across 3 and 7.
- **Price matters critically:** At **-120** (requiring ~73.9% per leg to break even on a 2-team teaser), even crossing 3 and 7 has thin margins; at inflated **-130** or **-140** teaser pricing, the math turns strongly negative.

## Common parlay and teaser traps to avoid

Recognizing the patterns that quietly drain bankrolls helps keep multi-leg tickets honest:

- **Adding a heavy -500 "lock" leg for a tiny boost:** A -500 favorite still loses roughly 1 in 6 games, yet adds almost nothing to a parlay's multiplier while introducing fresh upset risk and extra vig.
- **Parlaying correlated props without checking the standalone prices:** Always compare the combined SGP odds against what the individual legs imply; if the correlation haircut is steep, a single straight prop often carries far cleaner value.
- **Teasing totals instead of spreads:** Moving an Over/Under by 6 points does not capture the dense 3-point and 7-point clusters that make NFL spread teasers unique.
- **Chasing earlier Sunday losses with a Sunday Night 5-leg parlay:** High-variance tickets have low hit rates by design and are the worst way to try recovering a losing afternoon.

## Practical bankroll discipline

1. Calculate exact implied probabilities and combined breakeven rates in our [NFL Odds Calculator](/nfl/odds-calculator) before placing multi-leg tickets.
2. Separate **straight bets** (flat, disciplined unit sizes) from small entertainment parlays so high-variance tickets never derail your budget.
3. Compare current spreads and moneylines on [NFL Odds](/nfl/odds) and visit [Responsible Gaming](/responsible-gaming) for limit-setting tools.`,
  },
  {
    slug: "nfl-playoff-picture-how-wild-card-clinching-magic-numbers-work",
    title: "NFL Playoff Picture Explained: Seeds, Wild Cards, Byes & Clinching Scenarios",
    excerpt: "How the 14-team NFL playoff bracket is built each January: division winners vs. Wild Cards, the No. 1 seed bye, reseeding rules and how clinching scenarios work.",
    category: "Playoffs",
    tags: ["NFL playoffs", "NFL Wild Card", "NFL playoff picture", "clinching scenarios", "Super Bowl LXI"],
    featured: false,
    seoTitle: "NFL Playoff Picture Explained: Seeds, Wild Cards & Clinching",
    seoDescription: "Learn how the 14-team NFL playoff bracket works: seeds 1–7 per conference, why only the #1 seed gets a bye, divisional reseeding and clinching scenarios.",
    publishedAt: "2026-12-04T02:05:00.000Z",
    sourceLinks: [
      { title: "NFL.com — Official NFL Playoff Picture & Tiebreakers", url: "https://www.nfl.com/standings/playoff-picture" },
      { title: "NFL Football Operations — Postseason Format & Seeding", url: "https://operations.nfl.com/the-rules/nfl-tie-breaking-procedures/" },
      { title: "Superbowl.gg — Live NFL Playoff Picture & Bracket", url: "https://superbowl.gg/nfl/playoffs" },
    ],
    body: `Every December and January, NFL broadcasts fill with graphics showing "In the Hunt," "Clinched Division," "Strength of Victory" and "Magic Numbers." While the weekly scenarios look tangled, the actual structure of the **14-team NFL postseason** follows clean, consistent rules.

Track live conference standings and live playoff probabilities anytime on our [NFL Playoff Picture hub](/nfl/playoffs) and [NFL Standings](/nfl/standings).

## How the 7 seeds per conference are assigned

The AFC and NFC each send **7 teams** to the playoffs (14 teams total across the 32-team league):

| Seeds | Who Qualifies | First-Round Status |
| --- | --- | --- |
| **Seed #1** | Best overall record among the 4 division champions | **First-round bye** + home-field advantage through the Conference Championship |
| **Seeds #2, #3, #4** | The remaining 3 division champions (ranked by record) | **Host a Wild Card game** in Round 1 |
| **Seeds #5, #6, #7** | Top 3 non-division winners in the conference (**Wild Cards**) | **Play on the road** in the Wild Card round |

One consequence surprises casual fans every season: **a 9–8 division champion always earns a top-4 seed and hosts a Wild Card game over a 12–5 Wild Card team** (which is capped at Seed #5). Division titles guarantee a home playoff opener, regardless of record differential.

## Wild Card matchups and Divisional Round reseeding

The NFL does **not** use a fixed March Madness-style bracket. Instead, the league **reseeds after Wild Card Weekend**:

- **Wild Card Weekend (6 games total, 3 per conference):**
  - Seed #7 visits Seed #2
  - Seed #6 visits Seed #3
  - Seed #5 visits Seed #4
  - Seed #1 rests on its bye week.
- **Divisional Round (4 games total, 2 per conference):**
  - Seed #1 hosts the **lowest remaining seed** (largest seed number still alive—for example, if #7 upsets #2, then #7 goes to #1; if #2, #3 and #4 all win, then #4 goes to #1).
  - The other two Wild Card winners meet at the **higher remaining seed's stadium**.
- **Conference Championships (2 games):** Higher remaining seed hosts for the Lamar Hunt Trophy (AFC) and George Halas Trophy (NFC).
- **Super Bowl LXI:** Played at a neutral site—SoFi Stadium in Inglewood, California on February 14, 2027.

## Why the No. 1 seed is the biggest edge in football

When the NFL expanded the playoffs from 12 teams to 14 teams in 2020, it eliminated the #2 seed's first-round bye. Only **one team per conference** now gets a bye.

That makes the race for Seed #1 worth far more than a normal seeding bump:
1. **Guaranteed advance to the Divisional Round** (avoiding single-elimination upset risk on Wild Card Weekend).
2. **Extra rest and game-planning week** while opponents play a physical postseason game.
3. **Home-field advantage** for every conference playoff game up to the Super Bowl.

## How clinching scenarios and magic numbers work

A **magic number** is the combined total of **your own wins plus your closest rival's losses** needed to guarantee finishing ahead of them.

For example, with 4 games left, if Team A is 10–3 and Team B is 8–5 (two games behind), Team A's raw magic number to clinch a better record is **3** (e.g., two Team A wins + one Team B loss, or three Team A wins)—reduced to **2** if Team A already owns the head-to-head tiebreaker over Team B.

When teams finish tied, the NFL applies its ordered tiebreaker ladder—starting with **head-to-head**, then **division record** (within a division) or **conference record** (for Wild Cards and conference seeding), followed by **common games**, **strength of victory (SOV)** and **strength of schedule (SOS)**. For the complete step-by-step ladder, read our [NFL Playoff Seeding & Tiebreakers Explained](/blog/nfl-playoff-seeding-tiebreakers-explained) guide.

## Understanding "Strength of Victory" vs. "Strength of Schedule"

Late in December, clinching scenarios frequently mention obscure third-party games—for instance, *"Team A clinches with a win plus a Team X loss (Strength of Victory)."* Here is what those two metrics actually measure:

- **Strength of Victory (SOV):** The combined winning percentage of **all opponents a team has defeated** that season. Beating contenders lifts SOV; beating bottom-tier teams lowers it. Even in Weeks 17 and 18, games involving teams you beat back in September can still shift your SOV tiebreaker.
- **Strength of Schedule (SOS):** The combined winning percentage of **all opponents a team has played** (wins and losses combined).
- **Why three-way ties behave differently:** When three or more clubs tie for one Wild Card berth, the NFL first eliminates all but the single highest-ranked club from any same-division pair using division tiebreakers, and only applies head-to-head if one team swept all other tied clubs (or lost to all of them). Otherwise the ladder jumps straight to **conference record**.

Follow the live race on [NFL Playoffs](/nfl/playoffs), check upcoming matchups on the [NFL Schedule](/nfl/schedule) and see how postseason contenders are priced on [Super Bowl LXI Odds](/super-bowl/odds).`,
  },
  {
    slug: "nfl-flex-scheduling-primetime-tv-rules-sunday-monday-thursday",
    title: "NFL Flex Scheduling Rules Explained: SNF, MNF, TNF & Week 18",
    excerpt: "How NFL flexible scheduling moves games into Sunday Night, Monday Night and Thursday Night Football—including eligible weeks, notice deadlines and Week 18 rules.",
    category: "Season Guide",
    tags: ["NFL flex scheduling", "Sunday Night Football", "Monday Night Football", "Thursday Night Football", "NFL schedule"],
    featured: false,
    seoTitle: "NFL Flex Scheduling Rules: SNF, MNF, TNF & Notice Deadlines",
    seoDescription: "Official NFL flexible scheduling rules: eligible weeks and advance notice deadlines for Sunday Night, Monday Night, Thursday Night Football and Week 18.",
    publishedAt: "2026-12-04T02:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com — Flexible Scheduling Procedures", url: "https://www.nfl.com/schedules/flexible-scheduling-procedures" },
      { title: "NFL Football Operations — Making the NFL Schedule", url: "https://operations.nfl.com/calendar-events/nfl-schedule/making-the-schedule" },
      { title: "Superbowl.gg — Live 2026 NFL Schedule & Broadcasts", url: "https://superbowl.gg/nfl/schedule" },
    ],
    body: `The NFL releases its full 272-game schedule every May, months before injuries, rookie breakouts and surprise collapses reshape the standings. To prevent late-season primetime broadcasts from showcasing eliminated teams while marquee playoff battles hide in regional 1:00 p.m. ET windows, the league uses **flexible scheduling**.

Because flex changes directly alter travel, rest intervals, stadium weather windows and weekly injury-report deadlines, knowing the exact rules helps fans, fantasy managers and analysts plan ahead. Always verify confirmed kickoff times and TV assignments on our live [NFL Schedule](/nfl/schedule).

## Official NFL flex windows and notice deadlines

Under current NFL flexible scheduling procedures, each primetime package has its own eligible weeks, usage cap and minimum advance notice:

| Primetime Window | Eligible Weeks | Flex Cap | Advance Notice Deadline |
| --- | --- | --- | --- |
| **Sunday Night Football (NBC)** | Weeks 5–10 & Weeks 11–17 | Up to **2 times** in Weeks 5–10; **unlimited** in Weeks 11–17 | **12 days** prior (Weeks 5–13); **6 days** prior (Weeks 14–17) |
| **Monday Night Football (ESPN/ABC)** | Weeks 12–17 | Any eligible week | **12 days** prior to the game |
| **Thursday Night Football (Prime Video)** | Weeks 13–17 | Up to **2 times** per season | **21 days** prior to the game |
| **Sunday Afternoon (1:00 ↔ 4:05/4:25 ET)** | Throughout late season | Network/league discretion | Typically announced 6–12 days prior |

## How the swap mechanism works

Flexible scheduling operates as a **direct swap**:

- Only games originally scheduled for **Sunday afternoon** (or explicitly listed as **TBD**) can be flexed into Sunday Night, Monday Night or Thursday Night Football.
- When a marquee Sunday afternoon game moves up to primetime, the **original primetime game drops back into a Sunday afternoon slot** (1:00 p.m., 4:05 p.m. or 4:25 p.m. ET).
- **Network protections:** CBS and Fox are allowed to protect a limited number of marquee Sunday afternoon matchups each season so primetime networks cannot strip away every blockbuster 4:25 p.m. ET national broadcast.
- **Short-week caps for Thursday flexing:** Moving a team from Sunday to Thursday compresses recovery to four days, which is why Thursday flexing requires **21 days' notice**, is capped at twice per season in Weeks 13–17, and respects league limits on total short-week Thursday games per club.

## Why Week 18 has no pre-assigned kickoff times

Week 18—the final weekend of the regular season—is handled separately from Weeks 5–17. When the schedule launches in May, **all 16 Week 18 games are left with unassigned dates and kickoff times**.

Immediately after **Week 17 concludes**, the NFL sets the entire Week 18 grid with two goals:
1. **Competitive integrity:** Games that directly affect each other's playoff qualification or seeding are placed in the **same time window** (for example, both kicking off simultaneously at 1:00 p.m. ET or 4:25 p.m. ET) so neither team knows the other's final score before taking the field and rests starters prematurely.
2. **Maximum stakes in standalone windows:** Two games with clear playoff implications move to a **Saturday doubleheader**, and a win-and-in or division-title showdown closes the regular season on **Sunday Night Football**—where the outcome cannot invalidate an earlier game's stakes.

## Why flex changes matter beyond TV listings

A flexed kickoff affects more than your television calendar:

- **Injury report deadlines shift:** Moving a game from Sunday to Monday or Thursday shifts the entire official club practice and game-status calendar by one to three days (see our [NFL Injury Report & Practice Status Guide](/blog/nfl-injury-report-practice-game-status-explained)).
- **Rest differentials change:** A club flexed to Monday night loses a day of recovery heading into its next Sunday matchup; a club flexed to Thursday gains a mini-bye afterward.
- **Outdoor weather windows shift:** Moving a late-December northern game from 1:00 p.m. ET sunlight to an 8:20 p.m. ET night kickoff can drop temperatures by 10–15°F and change wind patterns—important context when reviewing [NFL Odds](/nfl/odds).

## Quick planning tips for fans traveling to late-season NFL games

Because flex scheduling can move a Sunday afternoon ticket to Sunday night, Monday night, Saturday (in Week 18) or even Thursday night in Weeks 13–17, traveling fans can avoid surprises with three habits:

1. **Wait for the notice window before locking non-refundable flights:** For Weeks 5–13 Sunday games, wait until **12 days before kickoff** if either team is a realistic playoff contender; for Weeks 14–17, remember SNF can flex as late as **6 days prior**.
2. **Watch Week 18 travel buffers:** Because all 16 Week 18 games can land on Saturday afternoon, Saturday night, Sunday 1:00 p.m., Sunday 4:25 p.m. or Sunday Night Football, plan weekend lodging from Saturday morning through Monday morning if you are attending a divisional showdown.
3. **Check official synchronized game centers:** Rely on live schedule feeds rather than screenshots saved in August, since flexed kickoffs update both TV channels and fantasy/pick'em lock times automatically.

Check up-to-date kickoff timestamps, broadcast networks and live game centers on our [NFL Schedule](/nfl/schedule) and [NFL Scores](/nfl/scores) pages, and review the full season calendar in our [2026 NFL Season Guide](/blog/2026-nfl-season-guide-schedule-playoffs-super-bowl-lxi).`,
  },
];
