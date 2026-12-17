import type { EditorialSeedArticle } from "./blog-seed";

/** Daily articles, part 1: 19 Dec to 31 Dec 2026. Published at 12:00 UTC, one per day. */
export const dailySeedArticlesPart1: EditorialSeedArticle[] = [
  {
    slug: "what-do-x-y-z-and-star-mean-nfl-standings",
    title: "What Do x, y, z and * Mean in NFL Standings? Every Clinching Symbol Explained",
    excerpt: "The letters next to NFL team names show playoff status. Here is what x, y, z, * and e mean on superbowl.gg, and why other sites use different symbols.",
    category: "Playoff Guide",
    tags: ["NFL standings", "clinching symbols", "NFL playoffs", "magic number"],
    featured: false,
    seoTitle: "NFL Standings Symbols: What x, y, z, * and e Mean",
    seoDescription: "What the clinching letters x, y, z, * and e mean in NFL standings, how superbowl.gg labels them, and why other outlets assign them differently.",
    publishedAt: "2026-12-19T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Tie-breaking procedures", url: "https://www.nfl.com/standings/tie-breaking-procedures" },
      { title: "NFL Football Operations: The NFL Playoffs", url: "https://operations.nfl.com/the-game/the-nfl-playoffs/" },
    ],
    body: `Next to a team name in the standings you may see a single letter or an asterisk. On superbowl.gg, x means a team has clinched a playoff berth, y a division title, z a first-round bye, * the No. 1 seed, and e that a team is eliminated. Those symbols are not official NFL announcements, and other sites use different letters.

## What each symbol means on superbowl.gg

| Symbol | Meaning |
|---|---|
| x | Clinched a playoff berth |
| y | Clinched a division title |
| z | Clinched a first-round bye |
| * | Clinched the No. 1 seed |
| e | Eliminated from playoff contention |

The symbols come from the clinch markers in the ESPN standings feed, which we show as reported. Our own playoff odds are a separate calculation, a simulation of the remaining games, so a symbol and a percentage can look different for the same team. A team can carry x without knowing its final seed, which is why the [playoff picture](/nfl/playoffs) shows seeds separately.

## Why different sites use different letters

Sports sites do not share one standard. Some pair y with a wild card berth and z with a division title. Others reserve z for the top seed's bye and * for home-field advantage. A 2026 comparison of legends found at least three different systems in use. Before you compare two sites, read the legend on each one.

The NFL's own tie-breaking rules, which decide who sits where when records are equal, are explained on [NFL.com](https://www.nfl.com/standings/tie-breaking-procedures). The symbols are a shorthand for those rules, not a replacement for them.

## How to read clinching in December

Clinching usually comes in a predictable order. First a team locks a playoff berth (x), then a division (y), then a bye (z), and finally the No. 1 seed (*). A team that has x but not y still has a path to the division, so a late game can change its seed.

Elimination (e) works in reverse. A team is out when no combination of remaining results can put it in the field. For the teams still in doubt, the [clinched and eliminated tracker](/nfl/playoffs/eliminated) lists the exact conditions, and the [playoff predictor](/nfl/playoff-predictor) lets you choose the results yourself.

## How the symbols change during a race

Symbols change after results, not on a fixed schedule. Take a hypothetical team, the Northern Hawks, at 9-6 with two games left. It has already secured a playoff berth, so it shows x. It leads its division by one game, but the rival still has a path to a tie in the standings. The Hawks do not show y yet.

If the Hawks win their next game and the rival loses, the division lead becomes unbeatable, and the symbol changes to y. Their seed may still move, because a first-round bye depends on the other conference results. That is why z and * can stay blank until the final game of the season.

This is also why the symbol you see on a given day can be out of date after the next game. Scores update during the game, and the standings feed reflects a clinch once the result is final. If a symbol looks wrong, compare it with the final scores on the [scores page](/nfl/scores) and with the conditions on the [eliminated tracker](/nfl/playoffs/eliminated).

## Why e is the most important symbol to check

A team marked e has no remaining result that puts it in the playoffs. For a fan, that is a clear answer. For a team that is close to e but not marked, the conditions matter. Read the scenario for that team before deciding that its season is over. The [playoff predictor](/nfl/playoff-predictor) shows every path a team still has, which is more useful than a single symbol.

## Using the symbols with the playoff odds

The percentage next to a team on the [playoff picture](/nfl/playoffs) is a different measure from the symbol. A team can show a high playoff chance and no clinch yet, because the simulation still allows a path where it misses. A team with x has a playoff berth in the standings feed, so its chance should be near 100 percent. When the two disagree, check the feed's timestamp and the latest scores before drawing a conclusion.

## Key takeaways

- x = clinched a playoff berth, y = clinched a division, z = clinched a first-round bye, * = clinched the No. 1 seed, e = eliminated on superbowl.gg.
- Other sites may use other letters for the same status. Always check the legend first.
- The symbols come from the ESPN standings feed and are not official NFL announcements.
- Use the [playoff picture](/nfl/playoffs) and the [eliminated tracker](/nfl/playoffs/eliminated) to see the conditions behind each symbol.

## FAQ

### Does a symbol mean the team is officially in the playoffs?

Not in an official sense. Our markers come from the clinch status in the ESPN standings feed. The NFL announces its own playoff field when the regular season ends.

### Why does one team show x but not y?

x means a playoff berth is secured. y needs a division title, which depends on the division race and tiebreakers. A team can be in the playoffs and still be unable to win its division.

### Which symbol matters most?

It depends on the team. For a contender, z and * decide home games and rest. For a bubble team, x is the goal.`,
  },
  {
    slug: "how-many-wins-does-it-take-to-make-nfl-playoffs",
    title: "How Many Wins Does It Take to Make the NFL Playoffs?",
    excerpt: "There is no fixed win total for an NFL playoff spot. Here is how wins, division races and tiebreakers decide the seven teams per conference.",
    category: "Playoff Guide",
    tags: ["NFL playoffs", "wins needed", "NFL standings", "tiebreakers"],
    featured: false,
    seoTitle: "How Many Wins Make the NFL Playoffs? Explained",
    seoDescription: "There is no fixed number of wins for an NFL playoff spot. See how division races, wild cards and tiebreakers decide the seven teams in each conference.",
    publishedAt: "2026-12-20T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations: The NFL Playoffs", url: "https://operations.nfl.com/the-game/the-nfl-playoffs/" },
      { title: "NFL.com: Tie-breaking procedures", url: "https://www.nfl.com/standings/tie-breaking-procedures" },
    ],
    body: `There is no fixed number of wins that guarantees an NFL playoff spot. Each conference has seven places: four division winners and three wild cards. A team with a strong record can miss out if a division rival wins the title, and a team with a modest record can get in if the schedule and tiebreakers fall its way.

## Why the win total changes every year

The NFL plays 17 games, but teams do not all face the same schedule. Strength of schedule, division games and the mix of conference opponents all change how many wins a playoff team needs. In a weak division, a team with a losing record can still win the title. In a strong division, a record that looks safe in November can become a miss in January.

## How the seven spots are filled

Division winners take seeds 1 through 4, ordered by record. The three remaining spots go to the best teams that did not win their division. Ties in a division race are broken by a set order of tiebreakers, explained on the [official tiebreaker page](https://www.nfl.com/standings/tie-breaking-procedures).

Because wild cards compete with teams in other divisions, a team can be the sixth-best record in its conference and still be out. Use the [playoff picture](/nfl/playoffs) to see who is in, who is out and who is still alive.

## What to watch in December

Count the remaining games for every team in your conference's race. Note which of those games are against division rivals, because they count twice in tiebreakers. Then check whether a team can finish with the same record as a rival and still lose the tiebreaker.

The [playoff predictor](/nfl/playoff-predictor) lets you choose the results of the remaining games and watch the seeds change. That is the quickest way to see what a team needs.

## A worked example: the 10-7 team in a tight division

Take a hypothetical team, the Coastal Pilots, at 10-7 with one game left. Their division rival is 9-8 with one game left. In a tight division, the rival's final game can decide the title. If the Pilots win and the rival loses, the Pilots win the division and reach the playoffs. If both teams win, the tiebreakers decide the seed, and the Pilots need to check head-to-head and division records.

Now change one detail. Suppose the Pilots lose. They could still reach the playoffs as a wild card if enough other conference games go their way. For a 10-7 team, that path depends on several results, which is why the final week can feel so uncertain.

Notice what the example does not show. A 10-7 record does not guarantee a spot, and a 9-8 record does not rule one out. The result depends on the division and on the tiebreakers, which is why we recommend checking the scenarios instead of guessing from the record. The [division standings](/nfl/standings) show each team's record, and the [playoff predictor](/nfl/playoff-predictor) lets you set both games and see the seeds change.

## Why records alone can mislead

Two teams with the same record can have very different playoff paths. One may have won its head-to-head games and the other may have lost them. One may play a schedule of stronger opponents. Records are the starting point, and the tiebreaker order is what settles close races. That is why the question "how many wins" is answered best by a scenario, not by a single number.

## How tiebreakers come into play

When two teams finish with the same record, the NFL uses a set order of tiebreakers. For teams in the same division, the first step is head-to-head results, followed by division record, common games and conference record. Those steps decide most division titles and many wild card spots. A team that loses a tiebreaker can miss the playoffs even with a winning record, so the number of wins alone never settles a race.

Tiebreakers also matter for teams from different divisions. Conference record and strength of victory can separate teams that finished level. The full procedure is on the official NFL tiebreaker page, and the [playoff predictor](/nfl/playoff-predictor) applies the main steps when it computes the seeds.

## Key takeaways

- There is no fixed win total for a playoff spot. Division races and tiebreakers decide it.
- Seven teams per conference qualify: four division winners and three wild cards.
- Division games matter twice: they change the record and the tiebreakers.
- Use the [playoff predictor](/nfl/playoff-predictor) to test scenarios before you assume a team is safe.

## FAQ

### Can a team with 10 wins miss the playoffs?

Yes. A 10-win team can miss if a division rival wins the title or if other teams in its conference finish with better records.

### Can a team with 9 wins make the playoffs?

Yes, in years when the conference is weak or a division is unusually poor. Check the current standings for the exact seeding.

### What is the fastest way to see what a team needs?

Look at the team's remaining games and run them through the [playoff predictor](/nfl/playoff-predictor). Each scenario shows the seeds it produces.`,
  },
  {
    slug: "nfl-kickoff-times-europe-uk-brazil-explained",
    title: "NFL Kickoff Times in Europe, the UK and Brazil: How to Convert Eastern Time",
    excerpt: "NFL kickoffs are listed in Eastern Time. Here is how to convert them to Central European, UK and Brazilian time, and where the conversion changes.",
    category: "Schedule and TV",
    tags: ["NFL kickoff times", "time zones", "NFL schedule", "international fans"],
    featured: false,
    seoTitle: "NFL Kickoff Times in Germany, UK and Brazil",
    seoDescription: "How to convert NFL kickoff times from Eastern Time to Germany, the UK, Brazil and Mexico, with examples and the weeks when the difference changes.",
    publishedAt: "2026-12-21T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Schedules", url: "https://www.nfl.com/schedules/" },
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
    ],
    body: `NFL kickoffs are listed in Eastern Time (ET). For most of the season, Germany is six hours ahead of ET, the UK is five hours ahead, and Brazil's Brasilia time is two hours ahead. Mexico City is one hour behind ET. The gaps can shift for a few weeks each spring and autumn when the countries change their clocks at different dates.

## Quick conversion table

| Kickoff (ET) | Germany | UK | Brazil (Brasilia) | Mexico City |
|---|---|---|---|---|
| 1:00 PM | 7:00 PM | 6:00 PM | 3:00 PM | 12:00 PM |
| 4:25 PM | 10:25 PM | 9:25 PM | 6:25 PM | 3:25 PM |
| 8:20 PM | 2:20 AM (next day) | 1:20 AM (next day) | 10:20 PM | 7:20 PM |

Times are for a standard winter week. Check the gap on the day you watch.

## Why the gap changes

The United States moves its clocks in March and November. Germany and the UK do the same, but on different dates. Brazil stopped using daylight saving time in 2019, so its gap to ET is two hours all year. Mexico City stopped changing its clocks in 2022 and is one hour behind ET all year.

For the weeks when the clocks change in only one country, the gap is one hour different from the usual figure. Always convert from the date of the game.

## Late-night kickoffs

The late afternoon and night slots, around 8:20 PM ET, are the hardest for European fans. An 8:20 PM ET kickoff is shortly after 2 AM in Germany. For those games, recording the match or following the [live scores](/nfl/scores) is often easier.

## Where to check the time that matters

The [NFL schedule](/nfl/schedule) lists every kickoff in ET with the TV network. The [TV schedule](/nfl/tv-schedule) adds the broadcaster for each game. Times on the schedule can change after the first release, so check the day before you plan to watch.

## Planning a Sunday across time zones

A typical Sunday has three windows: an early afternoon kickoff, a late afternoon game and a night game. For a fan in Germany in winter, the early window starts at 7:00 PM, the late window at 10:25 PM and the night window at 2:20 AM the next day. For a fan in Brazil, the same games start at 3:00 PM, 6:25 PM and 10:20 PM.

If you want to watch the full day, plan around the early and late windows. The night game is often easier to watch as a recording or on a phone while you follow the [live scores](/nfl/scores). Set a reminder for each kickoff in your own time zone, and check the [schedule](/nfl/schedule) on the day in case a game has moved.

## Why the time difference matters for the playoffs

Playoff games are often scheduled with the same afternoon and evening windows as the regular season, but the playoff calendar is shorter and tighter. Wild Card weekend can have games across several days, and the national windows change with the matchups. A fan who follows one team needs the kickoff for that team's game, not a general time for the whole weekend.

## A simple way to convert any kickoff

Start with the Eastern Time kickoff. Add six hours for Germany, five for the UK, two for Brazil and subtract one for Mexico City. Then check whether either country has changed its clocks in the past few weeks, because that changes the gap by one hour. The method works for any NFL game in the schedule.

## Key takeaways

- NFL kickoffs are listed in Eastern Time. Germany is usually six hours ahead, the UK five, Brazil two.
- Mexico City is one hour behind ET all year.
- The gap changes for a few weeks in spring and autumn when countries change their clocks on different dates.
- Schedule changes are common in December, so check the [schedule](/nfl/schedule) on the day you watch.

## FAQ

### What time is a 1:00 PM ET NFL game in Germany?

Usually 7:00 PM Central European Time in winter. The time is the same in summer because both the US and Germany move their clocks.

### Why is Brazil two hours ahead of New York?

Brasilia time is UTC minus three hours, while New York in winter is UTC minus five. Brazil has not used daylight saving time since 2019.

### Are NFL kickoff times final?

They can move. The NFL and broadcasters can change games after the initial schedule, especially in the final weeks.`,
  },
  {
    slug: "nfl-christmas-day-games-2026-how-to-watch",
    title: "NFL Christmas Day Games 2026: Times, Channels and How to Watch",
    excerpt: "Three NFL games are scheduled on Christmas Day 2026, with kickoff times in Eastern Time and the platform for each game. Here is what to know before you watch.",
    category: "Schedule and TV",
    tags: ["NFL Christmas games", "NFL schedule 2026", "Netflix NFL", "FOX NFL"],
    featured: false,
    seoTitle: "NFL Christmas Day 2026 Games: Times and Channels",
    seoDescription: "The NFL Christmas Day 2026 games with kickoff times in ET, the broadcaster for each, and how to convert the times for Europe and Brazil.",
    publishedAt: "2026-12-22T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Schedules", url: "https://www.nfl.com/schedules/" },
      { title: "NFL.com: Watch NFL games", url: "https://www.nfl.com/" },
    ],
    body: `Christmas Day 2026 is a Friday, and the NFL has three games scheduled. The Green Bay Packers play at the Chicago Bears at 1:00 PM ET, the Buffalo Bills play at the Denver Broncos at 4:30 PM ET, and the Los Angeles Rams play at the Seattle Seahawks at 8:15 PM ET. Two games stream on Netflix and one is on FOX.

## The three games

| Kickoff (ET) | Matchup | Broadcaster |
|---|---|---|
| 1:00 PM | Packers at Bears | Netflix |
| 4:30 PM | Bills at Broncos | Netflix |
| 8:15 PM | Rams at Seahawks | FOX |

Schedules can change, so confirm the platform on the [TV schedule](/nfl/tv-schedule) before you plan the day.

## Times for fans outside the US

The 1:00 PM ET game is 7:00 PM in Germany and 6:00 PM in the UK. The 4:30 PM ET game is 10:30 PM in Germany and 9:30 PM in the UK. The 8:15 PM ET game falls after midnight in Germany, at 2:15 AM on December 26. Brazilian fans see the times two hours ahead of ET. The [schedule conversion guide](/blog/nfl-kickoff-times-europe-uk-brazil-explained) shows how to adjust for other countries.

## Watching on Netflix and FOX

Netflix games require a Netflix subscription. FOX games are on FOX or FOX Sports apps in regions where the network is available. Outside the US, the streaming rights differ by country, so check the official service in your region before the day.

## Why Christmas games matter

The NFL has played on Christmas for decades, and the holiday slate is one of the most watched of the year. Teams in playoff races treat these games as high stakes, so the standings can change quickly. Follow the [live scores](/nfl/scores) to see results as they come in.

## Planning the day: a viewing guide

Christmas Day is a long day of football. The first game starts at 1:00 PM ET, the second at 4:30 PM ET and the third at 8:15 PM ET. In Germany, that is 7:00 PM, 10:30 PM and 2:15 AM the next day. In the UK, the times are 6:00 PM, 9:30 PM and 1:15 AM. In Brazil, they are 3:00 PM, 6:30 PM and 10:15 PM.

Before the day, check that your streaming device supports the platform for the Netflix games, and that your internet connection can handle a live stream. If you plan to watch the late game, make sure your account is signed in before the kickoff so you do not miss the start.

## Keeping track of the other games

The Christmas games are only part of the week's action. The [scores page](/nfl/scores) shows every game as it happens, and the [games page](/games) gives the game center for each matchup. Use them to follow the playoff race while you watch one game.

## What the Christmas games mean for standings

A Christmas game can change a playoff race quickly. A team in a tight division may need the result to clinch or to avoid elimination. Check the [playoff picture](/nfl/playoffs) before each game to see what a win or a loss would do to the seeds, and use the [playoff predictor](/nfl/playoff-predictor) to test the outcome.

## Why the late game is the one to plan around

The 8:15 PM ET kickoff starts at 2:15 AM in Germany, which is the hardest slot for European fans. A recording avoids the late start, but the result is visible on the scores page. If you want to watch live, consider a short nap before the game, or follow the first quarter and then the second half on a replay.

Brazilian fans see the same game at 10:15 PM, which is a more practical time. Check the [schedule](/nfl/schedule) once the Christmas week begins, because the NFL sometimes adjusts the kickoff windows after the matchups are set.

## Key takeaways

- Three NFL games are scheduled on Christmas Day 2026: 1:00 PM, 4:30 PM and 8:15 PM ET.
- Two games are on Netflix and one on FOX, according to the NFL schedule.
- The times in Europe and Brazil are several hours later or earlier, so convert from ET.
- Check the [TV schedule](/nfl/tv-schedule) for last-minute changes.

## FAQ

### Do I need a Netflix subscription to watch the Christmas games?

Yes, for the Netflix games. Check the current Netflix terms for your country.

### What time does the last Christmas game start in Germany?

At 2:15 AM on December 26 for the 8:15 PM ET game.

### Where can I see the scores?

On the [NFL scores page](/nfl/scores), which updates during the games.`,
  },
  {
    slug: "can-team-with-losing-record-make-nfl-playoffs",
    title: "Can a Team With a Losing Record Make the NFL Playoffs?",
    excerpt: "Yes, it has happened. Here is how a losing record can still reach the playoffs in a 17-game season, and what has to go right.",
    category: "Playoff Guide",
    tags: ["NFL playoffs", "losing record", "division winners", "NFL standings"],
    featured: false,
    seoTitle: "Can a Losing Record Make the NFL Playoffs?",
    seoDescription: "How a team with a losing record can still reach the NFL playoffs by winning a weak division, with the 2020 Washington Football Team as the best-known example.",
    publishedAt: "2026-12-23T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations: The NFL Playoffs", url: "https://operations.nfl.com/the-game/the-nfl-playoffs/" },
      { title: "NFL.com: Tie-breaking procedures", url: "https://www.nfl.com/standings/tie-breaking-procedures" },
    ],
    body: `Yes. A team with a losing record can reach the NFL playoffs, usually by winning a division with a weak field. The best-known example is the 2020 Washington Football Team, which finished 7-9, won the NFC East and hosted a playoff game. Under the current format, a division title is enough to get in, whatever the record.

## Why a division title can beat a better record

Each division winner gets a playoff spot, even when another team in the conference finishes with more wins. The NFL does not award the spot to the best record in the conference. A 7-9 team that wins its division is in, while a 9-8 team that finishes second is out if it misses the wild card.

## What a losing team needs

A team with a losing record needs three things. It must win its division. Its rivals in the division must lose enough games to let it win the tiebreaker. And it must avoid a schedule where the wild card race shifts against it. The [tiebreaker procedures](https://www.nfl.com/standings/tie-breaking-procedures) show how the NFL orders teams when records are equal.

## How often it matters

Most years, every playoff team has a winning record. A losing record in the playoffs is a rare case, and it depends on how weak a division is. When a division has four teams near .500, the winner can finish below .500. Track the [division standings](/nfl/standings) to see which divisions are open.

## What the playoff picture shows

The [playoff picture](/nfl/playoffs) lists the seeds and the odds for each team. A team with a losing record can show a playoff chance, usually because its division is tied or close. Use the [playoff predictor](/nfl/playoff-predictor) to see the path.

## The 2020 example in more detail

The 2020 Washington Football Team finished 7-9, which was enough to win the NFC East that season. Because a division winner earns a playoff spot, the team hosted a Wild Card game as the No. 4 seed. It lost that game to the Tampa Bay Buccaneers, the No. 5 seed, so the season ended in the first round.

The example shows the difference between making the playoffs and winning a game there. A losing record can get a team in, but the playoff path is harder, because the team is seeded lower and faces a stronger opponent in the first round. Seeds, rest and home games all depend on the division result.

## Why a weak division matters

A division with four teams near .500 can produce a champion with a losing record. The division race becomes a contest of tiebreakers, and a team that wins the division gets the spot even when another team in the conference has a better record. That rule is the main reason a losing record can reach the playoffs.

## How to check whether a division is still open

Look at the [division standings](/nfl/standings) and count the games left for each team in the division. Pay attention to head-to-head games, because they decide many tiebreakers. A team that controls its own division games can still lose the title on a tiebreaker, so check the full set of results.

## What a losing division winner means for the bracket

A division winner with a losing record keeps the rights of any division winner. It is seeded by its record among the division winners, so it may be seeded below teams with better records that did not win their divisions. That can mean a tough first-round game against a wild card team with a better record, and no guarantee of a home game.

The bracket order follows the playoff format, not the record alone. Fans who look only at records are often surprised by the seeding, which is why the [playoff picture](/nfl/playoffs) lists the seeds separately from the records.

## Key takeaways

- A losing record can still reach the playoffs by winning a division.
- The 2020 Washington Football Team (7-9) is the best-known example.
- Division winners get a spot even when another team has a better record.
- Check the [division standings](/nfl/standings) to see whether a weak division is still open.

## FAQ

### Has a 7-9 team made the playoffs?

Yes. The 2020 Washington Football Team went 7-9, won the NFC East and reached the postseason.

### Is a losing record a sure sign of elimination?

No. Only a team that cannot reach the playoffs under any remaining result is eliminated. Check the [eliminated tracker](/nfl/playoffs/eliminated).

### Does the NFL have a rule against a losing team hosting a game?

Hosting depends on seeding. A division winner with a losing record can still host a wild card game if it has a higher seed than its opponent.`,
  },
  {
    slug: "how-long-is-an-nfl-game-average-length-halftime-overtime",
    title: "How Long Is an NFL Game? Average Length, Halftime and Overtime",
    excerpt: "An NFL game is 60 minutes of game time, but it takes much longer on the clock. Here is what makes up the average length, from halftime to overtime.",
    category: "NFL Rules",
    tags: ["NFL game length", "NFL halftime", "NFL overtime", "NFL rules"],
    featured: false,
    seoTitle: "How Long Is an NFL Game? Length, Halftime, Overtime",
    seoDescription: "How long an NFL game lasts, why 60 minutes of game time takes about three hours, how halftime and overtime work, and where to follow the clock.",
    publishedAt: "2026-12-24T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
      { title: "NFL.com", url: "https://www.nfl.com/" },
    ],
    body: `An NFL game has 60 minutes of game time, split into four 15-minute quarters. The clock stops for incomplete passes, out-of-bounds plays, penalties, timeouts and scores, so a game usually takes about three hours from kickoff to final whistle. Halftime, commercials, replay reviews and challenges add the rest.

## What makes up the three hours

Roughly one hour is actual play. The rest is spent on huddles, timeouts, measurements, replay reviews and the halftime break. Broadcasts add commercial breaks, which vary by network. A game with many scores, penalties and reviews runs longer than a game with few stoppages.

## Halftime

The halftime break is about 12 to 15 minutes including the broadcast break. Teams return to the field for the second half, and the network decides the length of the break in its own coverage.

## Overtime

In the regular season, overtime is 10 minutes. A tie is possible if neither team scores in overtime. In the playoffs, overtime periods are 15 minutes, and play continues until one team wins. The exact rules for overtime possession have changed several times, so check the [official NFL rulebook summary](https://operations.nfl.com/) for the current version.

## Following the clock on superbowl.gg

The [scores page](/nfl/scores) shows the quarter and clock for games in progress. The [games page](/games) gives the full game center, with the score, the stats and the odds.

## Why the clock matters in the final minutes

Each team has three timeouts in each half, and the clock stops after a timeout. Late in a half, a team with a timeout can stop the clock to set up a play. The two-minute warning comes at the end of each half, and the rules change near that point, so the final minutes often look different from the rest of the game.

These rules explain why a game can feel shorter or longer than the clock suggests. A team that is behind may use every timeout and every incomplete pass to stop the clock. A team that is ahead may run the ball to keep it moving. Both approaches add to the length of the game in real time.

## Reviews and challenges

Replay reviews and challenges add time to a game, though they are part of the rules and are meant to get calls right. A challenge can take a few minutes, and the officials decide whether the play stands. Long reviews are one of the reasons that late-game broadcasts run past three hours.

## Following a game from start to finish

If you want the full game, plan for about three hours and check the start time for your time zone on the [schedule](/nfl/schedule). The [scores page](/nfl/scores) shows the quarter and the clock, so you can see how much time is left while you do something else.

## Why some games run much longer

Game length depends on the number of stoppages, not only the number of plays. A game with several scoring drives, many penalties and a long replay review can run well past three hours. A game with quick scores and few stoppages can finish closer to two and a half hours. Weather, injuries and a long injury timeout also add time.

The total time on the clock is a useful way to plan your day, but the clock does not tell you the pace of the game. Check the [scores page](/nfl/scores) for the quarter and the time left, and use the [games page](/games) to see the drive-by-drive summary when the game ends.

## Key takeaways

- 60 minutes of game time takes about three hours on the clock.
- Halftime is about 12 to 15 minutes, including broadcast breaks.
- Regular-season overtime is 10 minutes. Playoff overtime periods are 15 minutes.
- Follow live games on the [scores page](/nfl/scores).

## FAQ

### Are NFL games shorter than they used to be?

Not by much. The average length has stayed close to three hours for many years, because the clock still stops for the same reasons.

### Can an NFL regular-season game end in a tie?

Yes. If neither team wins in overtime, the game ends in a tie. Playoff games do not end in a tie.

### How long is an NFL quarter?

15 minutes of game time. The clock stops, so each quarter takes much longer in real time.`,
  },
  {
    slug: "win-and-in-controls-its-own-destiny-nfl-meaning",
    title: "What “Controls Its Own Destiny” and “Win and In” Mean in the NFL",
    excerpt: "Two phrases appear in every December playoff race. Here is what they mean, how to check them, and why a team that controls its own destiny is not always safe.",
    category: "Playoff Guide",
    tags: ["win and in", "controls its own destiny", "NFL playoffs", "NFL scenarios"],
    featured: false,
    seoTitle: "Win and In, Controls Its Own Destiny: NFL Meaning",
    seoDescription: "What NFL commentators mean by win and in and controls its own destiny, with examples and how to check each scenario against the standings.",
    publishedAt: "2026-12-25T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations: The NFL Playoffs", url: "https://operations.nfl.com/the-game/the-nfl-playoffs/" },
      { title: "NFL.com: Tie-breaking procedures", url: "https://www.nfl.com/standings/tie-breaking-procedures" },
    ],
    body: `“Win and in” means a team makes the playoffs if it wins its final game, no matter what happens elsewhere. “Controls its own destiny” means a team can reach its goal through its own results alone. Both phrases describe a team that does not need help from other games, but the detail matters.

## Win and in

A team that is “win and in” has a path that ends with a win. If it beats its opponent, other results cannot keep it out. If it loses, other results still might put it in, but that depends on the scenarios. Commentators use the phrase when a single game decides a team's fate.

## Controls its own destiny

A team that controls its own destiny wins the division or a playoff spot if it wins its remaining games. Other results can still matter, because a team can finish with the same record as a rival and lose the tiebreaker. So “controls its own destiny” means the team's own wins are enough, not that every outcome is in its hands.

## Why the phrases can mislead

A team can control its destiny and still lose a tiebreaker. Division record, conference record and strength of victory can all change the seeding. A team that is “in” after one scenario can drop out after another, so check the full set of results.

## How to check it yourself

Start with the team's remaining games. Then open the [playoff predictor](/nfl/playoff-predictor) and set each game. The seeds update for every choice. The [eliminated tracker](/nfl/playoffs/eliminated) shows the conditions under which a team is out.

## A hypothetical week, step by step

Imagine a hypothetical team, the River Foxes, with one game left. A win puts them in the playoffs, so they are win and in. Their division rival is in the same position, and a tie in the standings would send the tiebreaker to head-to-head results. That means the River Foxes control their own destiny for the playoffs, but not for the division title.

Now add a third team. If that team wins, the River Foxes need their own win and a loss by the third team to take the seed they want. Commentators might say the River Foxes control their destiny, but the tiebreaker still matters. The clearest way to follow the week is to write down each team's remaining games and the result each one needs.

## Why commentators use the phrases

The phrases compress a complicated set of scenarios into one line. They help a viewer decide which game to watch. The short form can hide the tiebreakers, so when a commentator says a team controls its destiny, ask which result the team still needs from other games.

## Checking the scenarios yourself

Use the [playoff predictor](/nfl/playoff-predictor) to set each game, and watch the seeds change with every result. For a team that is close to elimination, the [eliminated tracker](/nfl/playoffs/eliminated) lists the conditions in plain language. The NFL's own [tiebreaker procedures](https://www.nfl.com/standings/tie-breaking-procedures) explain how ties are decided when the scenarios reach a tie.

## Why a team can lose its destiny to a tiebreaker

A team can win every game it needs and still miss the playoffs if a rival finishes with the same record and wins the tiebreaker. That is why commentators sometimes qualify the phrase with "if they win and the tiebreakers fall their way". The phrase describes the team's own results, but the tiebreaker is the other half of the story.

Head-to-head results are the first tiebreaker for two teams. If two teams in the same race split their games, the division record comes next, and so on through the list. Check the tiebreaker order before you assume that a win is enough.

## Key takeaways

- “Win and in” means a win guarantees a playoff spot, regardless of other games.
- “Controls its own destiny” means the team's own results are enough for its goal.
- Tiebreakers can still change the outcome, so check the full scenario.
- Use the [playoff predictor](/nfl/playoff-predictor) to test each path.

## FAQ

### Does win and in always mean a playoff spot?

Yes, for the team that is win and in. A win guarantees a playoff spot, though the seed depends on other results.

### Can a team control its destiny and still miss the playoffs?

Only if a tiebreaker goes against it. Check the head-to-head and division records.

### Where can I see every scenario for a team?

On the [team scenario pages](/nfl/playoffs/eliminated), which list the conditions for each team.`,
  },
  {
    slug: "nfl-waiver-wire-how-claims-work",
    title: "How the NFL Waiver Wire Works: Claim Order and Why Teams Lose Players",
    excerpt: "When a team releases a player, that player goes to waivers, where other teams can claim him. Here is how the claim order works and why it matters for rosters.",
    category: "NFL Rules",
    tags: ["NFL waiver wire", "NFL roster", "NFL transactions", "NFL rules"],
    featured: false,
    seoTitle: "NFL Waiver Wire Explained: How Claims Work",
    seoDescription: "How the NFL waiver wire works, from release to claim, why claims run in reverse standings order, and how teams use waivers during the season.",
    publishedAt: "2026-12-26T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
      { title: "NFL.com", url: "https://www.nfl.com/" },
    ],
    body: `When an NFL team releases a player, that player goes onto waivers. Other teams can claim him, and the claim order follows the standings: the team with the worst record has the highest priority. The waiver wire is how a team adds a player without trading for him, and it is one of the main ways rosters change during the season.

## From release to claim

A released player enters the waiver process. Any team can submit a claim during the waiver window. If more than one team claims the player, the claim goes to the team with the higher priority. If no team claims him, the player becomes a free agent and can sign with any team.

## Why the standings decide priority

Waiver priority runs in reverse order of the standings, so the team with the worst record gets the first pick. The order is designed to help weaker teams build depth. Priority can change during the season, because it follows each team's record.

## Why teams use waivers

Waivers are a cheap way to add depth. A team can claim a backup for injuries, a player with special teams value or a young player with upside. Claiming a player also costs the team its roster space, so the decision is always a trade-off.

## What to watch for in December

Waiver activity rises after the trade deadline and in the final weeks, when injuries and roster changes add up. Check the [team roster pages](/nfl/teams) to see who has been added or released, and follow the [NFL news](/nfl/news) for transaction reports.

## A claim in practice: a hypothetical example

Imagine a hypothetical team releases a backup tight end on a Tuesday. He goes onto waivers. Three teams want him. The team with the lowest priority in the standings order gets the first chance to claim, and the claims are processed in that order. If the highest-priority team claims him, the other two teams do not get him, and the player moves to his new team.

If no team claims him, he becomes a free agent and can sign with any team, including the team that released him. A player who clears waivers can also be signed to the practice squad, which is a different path onto a team. Each step depends on the league's rules for that season, so check the official summary when a claim matters to your team.

## Why waivers matter in December

Late-season waiver activity often follows injuries and playoff pressure. A team fighting for a seed may add a backup at a position where it is thin, while a team that has clinched may release players it does not need. The [team pages](/nfl/teams) list the active roster for each team, so you can see the gaps a claim is meant to fill.

## Why priority is not the same as strength

Priority reflects the standings, not the quality of the player. A strong team at the top of the order can still lose a claim to a weaker team with a higher position in the order, and the reverse can happen too. Priority is a rule for fairness between teams, not a ranking of players.

## What happens to a player who is not claimed

A player who clears waivers without a claim is free to sign with any team, including the team that released him. That can happen quickly, or the player can wait until the next roster opening. Some players return to their old team on a new contract, and others move to a different team that needs depth at their position.

The waiver process is also a source of tension between teams. A team that wants a player may have to claim him at a high cost in roster space, and a team that releases a player may hope he clears so it can keep him on the practice squad. Those decisions are the reason waiver news moves quickly during the season.

## Key takeaways

- A released player goes onto waivers, where other teams can claim him.
- Claims are decided by waiver priority, which runs in reverse order of the standings.
- A player who clears waivers becomes a free agent.
- Use [team pages](/nfl/teams) and [NFL news](/nfl/news) to track roster moves.

## FAQ

### Can a team claim any player on waivers?

Yes, as long as it has roster space and follows the league rules for the claim.

### Why is the worst team's claim first?

Waiver priority favors weaker teams, so they have a better chance to add depth.

### Is a waiver claim the same as a trade?

No. A claim takes a player from the waiver process, while a trade moves a player between teams directly.`,
  },
  {
    slug: "nfl-practice-squad-rules-explained",
    title: "NFL Practice Squad Rules: Roster Size, Elevations and Why Players Move",
    excerpt: "Practice squad players train with a team but are not on the 53-man roster. Here is how the practice squad works, what elevations are, and how teams use the squad.",
    category: "NFL Rules",
    tags: ["NFL practice squad", "NFL roster", "NFL elevations", "NFL rules"],
    featured: false,
    seoTitle: "NFL Practice Squad Rules: Size and Elevations",
    seoDescription: "How the NFL practice squad works, how many players a squad holds, what elevations are, and how teams move players between the squad and the active roster.",
    publishedAt: "2026-12-27T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
      { title: "NFL.com", url: "https://www.nfl.com/" },
    ],
    body: `The NFL practice squad is a group of players who train with a team but are not on its 53-man active roster. They can be signed to the squad, elevated for a game and later returned. The squad gives teams a way to develop young players and keep depth without using a full roster spot.

## Squad size

Under the 2026 rules, a practice squad holds 16 players, with an exception for certain international players. Teams fill the squad during the season and can change its makeup as players are signed or released. Check the current rules on the [NFL operations site](https://operations.nfl.com/) for any update, because the limit has changed over the years.

## What elevations are

An elevation lets a team bring a practice squad player onto the active roster for a single game, without signing him to the 53-man roster. The player returns to the squad after the game. Elevations are limited, both per player and per game, so teams plan them around the week's roster needs.

## Why players move

A practice squad player who performs well can be signed to the active roster, which is often a big step in salary and status. Players also move to other teams during the season, so a squad can change quickly.

## Following the roster on superbowl.gg

Team pages show the active roster and the injury list. Use the [team roster pages](/nfl/teams) to see the players for each team. The [NFL injuries page](/nfl/injuries) shows players who are listed as out, questionable or doubtful, which often drives elevation decisions.

## How practice squad players are paid

Practice squad players are paid on a separate scale from active roster players. Their weekly pay is lower, and it changes when they are elevated for a game. The difference in pay is one reason players move between the practice squad and the active roster, because a signing to the 53-man roster is a larger step in salary and in job security.

Pay rules are set in the collective bargaining agreement between the league and the players, so check the official NFL summary for the current figures. The important point for fans is that the practice squad is a development path, not a waiting room, and many players spend a season moving between the two lists.

## What a practice squad week looks like

Practice squad players train with the team during the week and follow the same schedule as the active roster. If a team needs a player for a game, it can elevate one or more squad players, and those players join the active roster for that game. After the game, they return to the squad unless the team signs them to the 53-man roster.

## Where to look for squad players

The NFL does not publish a single list of practice squad players that updates in real time. Team announcements and reliable reporting are the best sources. Our [NFL news](/nfl/news) section covers roster moves as they are reported, and the [team roster pages](/nfl/teams) show the active players for each team.

## Why the practice squad matters for the playoffs

Teams in a playoff run often need depth more than anything else. Injuries pile up in December and January, and a practice squad player who knows the system can fill a gap quickly. Teams sometimes elevate the same player several times in a row, which is a sign that the coaching staff trusts him.

Players on the practice squad also form a pipeline for the next season. A player who develops on the squad can earn a spot on the 53-man roster in the offseason, so the squad matters beyond the current year. The [team roster pages](/nfl/teams) show who is on the active roster, and the [NFL news](/nfl/news) covers squad moves as they happen.

## Key takeaways

- The practice squad is separate from the 53-man active roster.
- Under 2026 rules, a squad holds 16 players, with an exception for certain international players.
- An elevation lets a squad player play for a single game, then return to the squad.
- Use [team rosters](/nfl/teams) and the [injury page](/nfl/injuries) to track moves.

## FAQ

### Can a practice squad player play in a game?

Yes, if he is elevated to the active roster for that game.

### Does a practice squad player count toward the 53-man roster?

No. The 53-man roster and the practice squad are separate lists.

### Where can I see which players are on a practice squad?

Team roster pages list the active roster. Check the team's official site or the [NFL news](/nfl/news) for squad changes.`,
  },
  {
    slug: "nfl-tie-games-standings-how-ties-count",
    title: "How Do NFL Ties Count in the Standings and in the Playoff Math?",
    excerpt: "A tie counts as half a win and half a loss in the standings. Here is how ties are recorded, how they affect winning percentage and when they matter.",
    category: "NFL Rules",
    tags: ["NFL tie games", "NFL standings", "winning percentage", "NFL tiebreakers"],
    featured: false,
    seoTitle: "How NFL Tie Games Count in Standings and Playoffs",
    seoDescription: "How a tie game counts in NFL standings and winning percentage, when a regular-season game can end in a tie, and how ties affect playoff math.",
    publishedAt: "2026-12-28T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Tie-breaking procedures", url: "https://www.nfl.com/standings/tie-breaking-procedures" },
      { title: "NFL Football Operations: The NFL Playoffs", url: "https://operations.nfl.com/the-game/the-nfl-playoffs/" },
    ],
    body: `A tie in an NFL game is recorded as a tie in the standings, and it counts as half a win and half a loss when the league calculates winning percentage. A regular-season game can end in a tie if neither team scores in overtime. Playoff games do not end in ties; they continue until one team wins.

## How a tie is recorded

Standings show wins, losses and ties. A team with a tie is credited with half a win and half a loss in its winning percentage, so a 9-7-1 record has a winning percentage of about .559. That is the same value a team earns with a 9.5-7.5 record in the calculation.

## When ties happen

Overtime in the regular season lasts 10 minutes. If neither team scores, the game ends in a tie. Ties are rare, but they can change a playoff race, because a team with a tie can finish with the same winning percentage as a rival.

## How ties affect the playoff math

A tie can break a tiebreaker or create a three-way race. Teams with ties need to watch the standings closely, because a tie can end a race that would otherwise be decided by one game. Use the [playoff predictor](/nfl/playoff-predictor) to see how a tie changes the seeds.

## Where to see it

The [standings page](/nfl/standings) shows wins, losses and ties for every team, and the tiebreaker order is explained on the [NFL tiebreaker page](https://www.nfl.com/standings/tie-breaking-procedures).

## A tie in a real-looking race

Take two hypothetical teams in the same division. Team A finishes 9-7-1, and Team B finishes 9-8. Team A's winning percentage is 9.5 divided by 17, or about .559. Team B's is 9 divided by 17, or about .529. Team A finishes ahead on winning percentage, even though both teams have nine wins.

The example shows why ties matter. A single tie can move a team ahead of a rival with the same number of wins. In a close race, that small difference can decide a division title or a wild card spot, which is why teams sometimes say they would rather win a game than tie one.

## How overtime works in the regular season

In the regular season, overtime is 10 minutes. Each team gets a possession under the rules, and the game ends if either team scores on its possession. If neither team scores, the game is a tie. The overtime rules for the playoffs are different, and the playoffs keep going until one team wins.

## Where to see ties on superbowl.gg

The [standings page](/nfl/standings) shows wins, losses and ties for each team. The [playoff predictor](/nfl/playoff-predictor) treats ties as half wins in the calculation, so you can test what a tie does to the seeds before a game is played.

## Why teams avoid ties in close games

Coaches sometimes take a risk in overtime to win rather than settle for a tie. A tie helps a team's winning percentage a little, but it can also leave a playoff race open. A team that is one game out of a spot needs wins, not a half-win, so the decision to play for the win in overtime is often a simple calculation.

Ties also matter at the end of the season. A team that has a tie in its record can be level with a rival after the final game, and the tiebreaker order decides who moves on. For fans, a tie can be the most confusing result in the standings, which is why the tiebreaker page is worth bookmarking.

## Key takeaways

- A tie counts as half a win and half a loss in winning percentage.
- Regular-season overtime can end in a tie. Playoff games cannot.
- Ties can change tiebreakers and playoff races.
- Check the [standings](/nfl/standings) and the [playoff predictor](/nfl/playoff-predictor) when a tie is possible.

## FAQ

### Can a playoff game end in a tie?

No. Playoff games continue until one team wins.

### How is a tie counted in winning percentage?

As half a win and half a loss.

### Does a tie matter for the playoffs?

Yes, when it changes a tiebreaker or the winning percentage between teams with the same record.`,
  },
  {
    slug: "nfl-passer-rating-formula-worked-example",
    title: "How NFL Passer Rating Is Calculated (With a Worked Example)",
    excerpt: "NFL passer rating combines completions, yards, touchdowns and interceptions into one number. Here is the formula, a worked example and how to read the result.",
    category: "Stats Explainer",
    tags: ["NFL passer rating", "NFL stats", "quarterback rating", "NFL formula"],
    featured: false,
    seoTitle: "NFL Passer Rating Formula With a Worked Example",
    seoDescription: "The NFL passer rating formula step by step, a worked example for a quarterback line, the maximum and minimum values, and how to read the number.",
    publishedAt: "2026-12-29T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Stats", url: "https://www.nfl.com/stats/" },
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
    ],
    body: `NFL passer rating combines four measures into one number: completion percentage, yards per attempt, touchdown percentage and interception percentage. The result runs from 0 to 158.3. Each of the four parts is capped between 0 and 2.375, so one extreme number cannot dominate the rating.

## The four parts

Let C be completions, A attempts, Y passing yards, T touchdowns and I interceptions. The four components are:

- a = ((C / A) − 0.3) × 5
- b = ((Y / A) − 3) × 0.25
- c = (T / A) × 20
- d = 2.375 − ((I / A) × 25)

Each component is limited to a range from 0 to 2.375. The passer rating is then ((a + b + c + d) / 6) × 100.

## Worked example

A quarterback completes 20 of 30 passes for 300 yards, with 2 touchdowns and 1 interception.

- a = ((20 / 30) − 0.3) × 5 = (0.6667 − 0.3) × 5 = 1.833
- b = ((300 / 30) − 3) × 0.25 = (10 − 3) × 0.25 = 1.750
- c = (2 / 30) × 20 = 1.333
- d = 2.375 − ((1 / 30) × 25) = 2.375 − 0.833 = 1.542

The sum is 6.458. Divide by 6 and multiply by 100 to get a passer rating of about 107.6.

## How to read the number

A rating of 100 is strong. The highest possible rating is 158.3, reached when every component is at its maximum. Passer rating ignores sacks and rushing, so it measures passing only.

## Where to find it

The [stats page](/nfl/stats) lists passer ratings for the league, and each [player profile](/nfl/players) shows the season and game-by-game numbers.

## Comparing two quarterbacks with the formula

The formula is easiest to understand when you compare two lines. Here is a second quarterback with 25 completions on 35 attempts, 250 yards, one touchdown and no interceptions.

- a = ((25 / 35) − 0.3) × 5 = (0.714 − 0.3) × 5 = 2.071
- b = ((250 / 35) − 3) × 0.25 = (7.143 − 3) × 0.25 = 1.036
- c = (1 / 35) × 20 = 0.571
- d = 2.375 (no interceptions, so the part is at its maximum)

The sum is 6.053, and the rating is about 100.9. The first line in the earlier example produced about 107.6. The first quarterback has more touchdowns and a higher yards per attempt, while the second has a higher completion rate and no interceptions. The formula weighs those differences, which is why two very different lines can land close together.

## Why the cap matters

The cap at 2.375 stops a single very good number from carrying the rating. A quarterback with an extremely high yards per attempt still gets the same maximum for that part. The cap also keeps an interception-free game from pushing the rating past the top of the scale.

## Where to use the number

Passer rating is one of several stats for judging a passer. It does not include sacks, rushing yards or the quality of the defense. Use it with completion percentage, yards per attempt and team results. The [stats page](/nfl/stats) lists the league leaders, and each [player profile](/nfl/players) shows the game-by-game lines.

## Common mistakes when calculating passer rating

The most common mistake is forgetting to subtract the constants before multiplying. The formula uses 0.3 for completion percentage, 3 for yards per attempt, and 2.375 for the interception component, so each part starts from a different point. Another mistake is using percentages instead of decimals. A completion rate of 66.7 percent becomes 0.667 in the formula, not 66.7.

Check your result against the scale. A rating close to 158.3 is the highest possible, and a rating near zero means a poor game on every measure. If your answer falls outside that range, one of the parts has been calculated incorrectly.

## A third example: a rough game

A poor line shows the bottom of the scale. Take 15 completions on 35 attempts for 150 yards, no touchdowns and three interceptions.

- a = ((15 / 35) − 0.3) × 5 = (0.429 − 0.3) × 5 = 0.643
- b = ((150 / 35) − 3) × 0.25 = (4.286 − 3) × 0.25 = 0.321
- c = (0 / 35) × 20 = 0
- d = 2.375 − ((3 / 35) × 25) = 2.375 − 2.143 = 0.232

The sum is 1.196, which gives a rating of about 19.9. The three interceptions and the missing touchdowns pull the number down sharply, even though the completion rate is not terrible. That is the formula doing its job: it punishes turnovers heavily, because the interception component shrinks fast when the interception rate rises.

## Key takeaways

- Passer rating combines completion percentage, yards per attempt, touchdown percentage and interception percentage.
- Each part is capped between 0 and 2.375.
- The maximum rating is 158.3, and a 100 rating is strong.
- Find the numbers on the [stats page](/nfl/stats).

## FAQ

### Does passer rating include rushing?

No. It measures passing only.

### What is the highest possible passer rating?

158.3.

### Why is each part capped?

The cap keeps one extreme stat, such as a very high yards per attempt, from distorting the whole rating.`,
  },
  {
    slug: "how-to-read-nfl-box-score-every-column-explained",
    title: "How to Read an NFL Box Score: Every Column Explained",
    excerpt: "A box score lists every player's numbers for one game. Here is what each column means for passing, rushing, receiving, defense and special teams.",
    category: "Stats Explainer",
    tags: ["NFL box score", "NFL stats", "game stats", "NFL explained"],
    featured: false,
    seoTitle: "How to Read an NFL Box Score: Every Column",
    seoDescription: "How to read an NFL box score, with the passing, rushing, receiving, defense and special teams columns explained and examples for each.",
    publishedAt: "2026-12-30T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Stats", url: "https://www.nfl.com/stats/" },
      { title: "NFL.com: Scores", url: "https://www.nfl.com/scores/" },
    ],
    body: `A box score lists each player's numbers for one game, grouped by category. The categories are passing, rushing, receiving, defense and special teams. Once you know the abbreviations, a box score tells you more than the final score.

## Passing

The usual passing line is C/ATT, meaning completions and attempts, followed by yards, touchdowns and interceptions. A line of 20/30, 300, 2, 1 means 20 completions on 30 attempts for 300 yards, with two touchdowns and one interception. Some boxes add the passer rating, which combines those numbers into one figure.

## Rushing

Rushing lines show ATT (attempts), YDS (yards) and TD (touchdowns). Yards per attempt is found by dividing yards by attempts.

## Receiving

Receiving lines show REC (receptions), YDS and TD. The receptions column shows how many passes he caught, and yards divided by receptions gives his average gain per catch.

## Defense and special teams

Defensive lines include tackles, sacks, interceptions and forced fumbles. Special teams lines include field goals and punts. Column names vary a little by source, so read the header on each box.

## Team totals

Most box scores also list team stats: total yards, time of possession, penalties, turnovers and third-down efficiency. These help explain why a team won, even when the final score looks close.

## Where to find box scores on superbowl.gg

The [games page](/games) has the full game center for each matchup, with the box score, the odds and the stats for every player who appeared.

## Reading a sample box score line by line

Here is a hypothetical passing line from a box score: C/ATT 22/31, 265 YDS, 2 TD, 0 INT. Read it left to right. The quarterback completed 22 of 31 passes, which is a completion rate of about 71 percent. He threw for 265 yards, two of his passes were touchdowns and none were intercepted.

A rushing line such as 14 ATT, 68 YDS, 1 TD gives a yards-per-carry figure of about 4.9, found by dividing 68 by 14. A receiving line such as 6 REC, 81 YDS, 0 TD means six catches for 81 yards, or about 13.5 yards per catch. Combining those lines tells you more about a game than the score alone.

## Team totals and what they explain

The team totals at the bottom of the box show the total yards, time of possession, penalties, turnovers and third-down conversions. A team can lose the yardage battle and still win if it takes the ball away, so turnovers often matter more than the raw yards. Read the totals together with the score to see what decided the game.

## Where to find the full box score

Each game has a page in the [games center](/games), where the box score sits next to the odds and the game details. The [stats page](/nfl/stats) collects the league leaders for the season, so you can compare a single game with a player's full year.

## Why the box score matters more than the highlights

Highlights show the best plays, but the box score shows every play that counted. A quarterback can look sharp in the highlights and still have three turnovers that do not appear in the clips. A receiver may look quiet on the broadcast and still have the most targets. Reading the box score next to the highlights gives a more complete view of the game.

For fantasy players and analysts, the box score is the starting point for any review. Check the snap counts, targets and carries when they are listed, because they show how much a player was used rather than only what he produced.

## Key takeaways

- A box score groups each player's numbers into passing, rushing, receiving, defense and special teams.
- C/ATT means completions and attempts.
- Team totals show time of possession, penalties and turnovers.
- Find box scores in each [game center](/games).

## FAQ

### What does C/ATT mean?

Completions and attempts. A line of 20/30 means 20 completions on 30 attempts.

### Why do some box scores not list a player?

Players who did not play are usually left out, or listed as inactive.

### Where can I see stats for a whole season?

On the [stats page](/nfl/stats) and on each player's profile.`,
  },
  {
    slug: "week-18-starters-rest-what-nfl-rules-say",
    title: "Resting Starters in Week 18: What the NFL Rules Say and How to Read Injury Reports",
    excerpt: "When a playoff spot is already secure, teams sometimes rest starters in the final week. Here is what is allowed, what to watch on the injury report and why it matters.",
    category: "Playoff Guide",
    tags: ["NFL Week 18", "resting starters", "NFL injury report", "NFL playoffs"],
    featured: false,
    seoTitle: "Resting Starters in NFL Week 18: What to Expect",
    seoDescription: "Why NFL teams sometimes rest starters in Week 18, what the injury report says, and how to read player status before the final games.",
    publishedAt: "2026-12-31T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Injuries", url: "https://www.nfl.com/injuries/" },
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
    ],
    body: `In the final week of the regular season, some teams have already clinched a playoff spot or a seed. When that happens, a coach may rest starters to protect them from injury. The rules allow it, but the decision is made by each team, so the final week can look different from game to game.

## Why teams rest starters

A team that has clinched has less to gain from a win and more to lose from an injury. Resting a starter protects him for the playoffs. The trade-off is that a backup plays, and the team's chance of winning the game may drop.

## What the injury report tells you

The NFL injury report lists each player's status: out, doubtful, questionable or probable. The report is updated during the week and again before the game. A player listed as out will not play. A player listed as questionable may or may not play, so the final decision often comes close to kickoff.

## How to check before kickoff

Check the [injury page](/nfl/injuries) on the day of the game. Read the status for each starter and compare it with the team's playoff position on the [standings](/nfl/standings). A team that has clinched a bye may rest several starters, while a team still fighting for a seed may play them all.

## What the playoff picture shows

The [playoff picture](/nfl/playoffs) shows which teams have a clinch and which still have a path. A clinch often means the coach has room to rest players, but the decision is never automatic.

## How coaches explain a rest decision

Coaches usually explain a rest decision in terms of health and the playoff schedule. A team that has clinched wants its starters fresh for the first playoff game, and a coach may say that the goal is to avoid a late injury. Those explanations are often honest, but the decision also has a competitive side, because a backup-heavy team can lose a game that matters for another team's seed.

Fans can learn to read these announcements. A team that rests several starters after clinching is protecting its health and its position. A team that rests starters while still in a race may be taking a risk that changes the standings. The injury report and the playoff picture together show which situation applies.

## Rules and fairness

The NFL does not require teams to play starters in every game. Teams make lineup decisions within the rules and the injury reporting requirements. The league's injury report exists so that fans and opponents have accurate information, and it applies to every team. A team that hides a meaningful injury can face league review, so the report is the most reliable source.

## What to check on game day

Look at the injury report, the team's playoff position and the other games that affect the same race. The [injury page](/nfl/injuries) is the place to start, and the [standings](/nfl/standings) show whether a team has anything left to play for.

## How rest decisions affect the playoff race

A rest decision affects more than the team that makes it. If a team with a clinched bye rests starters and loses, a rival that needed the result gains ground. Fans in a race should read the injury report for the team that is resting, because a loss can change the seed of a team in another conference.

The decision also matters for fans who bet or follow odds. A rested starter can change the market price for a game, so check the injury designations before a number moves too far. The [odds page](/nfl/odds) shows the market prices for each game as they move.

## Key takeaways

- Teams that have clinched can rest starters to protect them for the playoffs.
- The injury report shows each player's status before kickoff.
- Check the [injury page](/nfl/injuries) and the [playoff picture](/nfl/playoffs) together.
- Resting decisions are made by each team, so they vary.

## FAQ

### Are teams allowed to rest starters?

Yes. Teams decide their own lineups, subject to the injury report rules.

### Where can I see if a starter is resting?

The injury report lists his status, and the team usually announces the decision before the game.

### Does resting starters change the playoff seeding?

It can, if the rested team loses. Check the [standings](/nfl/standings) for the current position.`,
  },
];
