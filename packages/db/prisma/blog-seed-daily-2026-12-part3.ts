import type { EditorialSeedArticle } from "./blog-seed";

/** Daily articles, part 3: 10 Jan to 17 Jan 2027. Published at 12:00 UTC, one per day. */
export const dailySeedArticlesPart3: EditorialSeedArticle[] = [
  {
    slug: "how-to-track-nfl-playoff-odds-yourself",
    title: "How to Track NFL Playoff Odds Yourself: Simulations, Market Prices and Limits",
    excerpt: "Playoff odds come from two different sources: simulations of the remaining games and prices from prediction markets. Here is how each one works and where they disagree.",
    category: "Playoff Guide",
    tags: ["NFL playoff odds", "playoff simulation", "prediction markets", "NFL playoffs"],
    featured: false,
    seoTitle: "How to Track NFL Playoff Odds: Simulations and Markets",
    seoDescription: "How NFL playoff odds are built from simulations of remaining games and prediction-market prices, where the two disagree, and how to use both.",
    publishedAt: "2027-01-10T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations: The NFL Playoffs", url: "https://operations.nfl.com/the-game/the-nfl-playoffs/" },
      { title: "NFL.com: Tie-breaking procedures", url: "https://www.nfl.com/standings/tie-breaking-procedures" },
    ],
    body: `There are two common ways to estimate an NFL playoff chance. A simulation plays out the remaining games many times and counts how often each team makes the playoffs. A prediction market sets a price for the same outcome, based on what people are willing to pay. The two are related, but they are not the same, and they can disagree for good reasons.

## How a simulation works

A simulation takes each remaining game and assigns a win probability, usually from team strength and the game context. It then plays out the rest of the season many times, applies the tiebreakers and counts how often each team reaches the playoffs. The result depends on the assumptions behind the win probabilities, so it is an estimate, not a guarantee.

## How market prices work

A prediction market price reflects what traders believe, and it moves with news such as injuries, weather and roster changes. Prices can be fast to react, but they also reflect the money on each side, and they can be thin in quiet markets.

## Where they disagree

Simulations react slowly to information that is not in the team strength numbers, such as a late injury. Markets can overreact to a single result. When the two differ, check the news and the remaining schedule before deciding which one to trust.

## How to use both on superbowl.gg

The [playoff picture](/nfl/playoffs) shows the simulated chances for each team. The [playoff predictor](/nfl/playoff-predictor) lets you set every remaining result yourself. Market prices for the games are on the [odds page](/nfl/odds).

## A worked example of a simulation and a market

Suppose a hypothetical team has a 40 percent chance of making the playoffs in a simulation, based on its remaining games and the strength of its opponents. A prediction market for the same outcome might trade at 55 cents, which implies a 55 percent chance. The gap can come from several sources: the market may have information the simulation does not, or traders may be reacting to a recent injury report. The simulation may also be using older assumptions about the team.

To decide which number to trust, check what changed. If a key player was ruled out this week, the market may be right to move faster. If the market moved on a rumor, the simulation may be more stable. Either way, the gap is a signal to look at the news and the remaining schedule, not a verdict on the team.

## How to combine the two

Use the simulation for a structured view of the remaining schedule. Use the market for a fast reading of the news. The [playoff picture](/nfl/playoffs) shows the simulated chances, and the [odds page](/nfl/odds) lists the market prices for the games. When both point the same way, the signal is stronger. When they disagree, check the injury report, the weather and any late roster changes before deciding.

## Limits to keep in mind

Neither number is a guarantee. A simulation can be wrong about a team's strength, and a market can be thin or move on a single headline. Playoff odds change after each game, so a number from last week may already be out of date. Check the timestamp on every number you use.

## When to trust the simulation and when to trust the market

A simulation is most useful for structured questions, such as how a team's chances change if it wins its next game. A market is most useful for reacting to news quickly. When the news is confirmed and the market has moved, the market may be ahead of the model. When the news is unconfirmed, the market can overreact, and the model may be steadier.

A practical rule is to check the source of each move. An official injury designation or a confirmed roster change is a solid reason to update your view. A rumor or a single social media post is less reliable, and it is safer to wait for confirmation before changing your estimate.

## Key takeaways

- Simulations estimate playoff chances by playing out the remaining games many times.
- Prediction-market prices reflect what traders believe and move with news.
- The two can differ, especially after late injuries or a surprising result.
- Use the [playoff picture](/nfl/playoffs), the [predictor](/nfl/playoff-predictor) and the [odds page](/nfl/odds) together.

## FAQ

### Are playoff odds guaranteed?

No. They are estimates that depend on their assumptions.

### Why does a market price differ from a simulation?

The market reacts to news and to what traders expect, while a simulation uses fixed assumptions about team strength.

### Where can I test a scenario?

On the [playoff predictor](/nfl/playoff-predictor), where you can set each remaining result.`,
  },
  {
    slug: "black-monday-nfl-coaching-changes-explained",
    title: "Black Monday in the NFL: Why Coaches Get Fired After the Regular Season",
    excerpt: "Black Monday is the nickname for the Monday after the regular season, when many NFL head coaches are dismissed. Here is where the name comes from and how the hiring process follows.",
    category: "NFL Business",
    tags: ["Black Monday", "NFL coaching changes", "head coach", "NFL hiring"],
    featured: false,
    seoTitle: "Black Monday in the NFL: Why Coaches Get Fired",
    seoDescription: "What Black Monday means in the NFL, why head coaches are often dismissed after the regular season, and how the hiring process follows.",
    publishedAt: "2027-01-11T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com", url: "https://www.nfl.com/" },
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
    ],
    body: `Black Monday is the nickname for the Monday after the NFL regular season ends, when teams that missed the playoffs often dismiss their head coaches. The name is a shorthand for a day of firings, and it is one of the busiest days on the league's coaching calendar. Many teams make their decisions in the following days, not all on the same Monday.

## Why coaches are dismissed

Teams usually change coaches after a poor season, a lost locker room or a stalled rebuild. A coach may also be dismissed after a long run of losses, or when a new owner or general manager wants a different approach. The decision is often made after the season, because a change in the middle of the year is harder to manage.

## What happens next

A team that dismisses its coach starts a search for a replacement. The search can include interviews with several candidates, and the NFL's diversity hiring policy requires teams to interview diverse candidates for head coach openings. The hiring process can take weeks, and the new coach often brings in a new staff.

## Following the changes

Coaching changes affect the standings, the schedule and the rosters for the next season. The [team pages](/nfl/teams) show each team's current coach and roster, and the [NFL news](/nfl/news) section covers hiring and firing reports as they happen.

## Signs a coach may be on the list

Fans and reporters look for a few signals when a coach's position is under pressure. A team that finishes well below its expectations, a team that loses games in the final minutes of close matches and a team that shows signs of a locker-room problem are all common warning signs. A change in ownership or in the front office can also raise the chance of a change on the field.

These signals are not proof. Some coaches survive a bad year because the team has a plan and the owner trusts it. Others are dismissed after a single poor season. The most reliable signal is the team's own statement, which often comes after the season ends.

## What a coaching search involves

A team that dismisses its coach begins a search, which can include the team's own assistants, coaches from other teams and candidates from college or the NFL. The search usually includes several interviews, and the team may name an interim coach to finish the season. The process can take weeks, and the new coach typically brings in a staff, so the change affects the whole team.

## Following the changes on superbowl.gg

The [team pages](/nfl/teams) show each team's current coach and roster. Check the [NFL news](/nfl/news) for reports on each search as they break, and compare the new coach's history with the team's roster before the next season.

## How to follow a search without the noise

Coaching searches generate a lot of reports, and many of them are speculation. Fans can separate the signal from the noise by looking for official statements from the team, confirmed interviews and the names that appear in several independent reports. A single rumor, even from a reliable outlet, is a starting point for a question, not an answer.

The timing of announcements is also worth tracking. Teams often announce a hire after the candidate has agreed to terms, and the official statement is the moment the search ends. Until then, reports can change quickly, so check the [NFL news](/nfl/news) and the team's own channels.

## Why the date is a shorthand

The phrase is a convenient label, not a legal deadline. Some firings come on the Monday, and others come the week after, once the team has finished its review of the season. Use Black Monday as the start of the season of changes, and expect the news to continue through January.

## Key takeaways

- Black Monday is the Monday after the regular season, when many head coaches are dismissed.
- Teams change coaches for poor results, locker-room issues or new leadership.
- The hiring process follows, and it can take weeks.
- Follow changes on the [team pages](/nfl/teams) and in the [NFL news](/nfl/news).

## FAQ

### Is Black Monday always the same date?

It is the Monday after the regular season, so the date changes with the calendar.

### Do all coaching changes happen on Black Monday?

No. Many decisions come in the days after, and some come during the season.

### Does a coaching change affect the playoffs?

Not directly, but it can affect the next season's roster and schedule.`,
  },
  {
    slug: "2027-nfl-division-matchups-how-rotation-works",
    title: "2027 NFL Division Matchups: How the Rotation Works and Where to Check",
    excerpt: "Each NFL team plays its three division rivals twice a season. Here is how the division games are set, how the rest of the schedule rotates and where to check the official 2027 matchups.",
    category: "Schedule and TV",
    tags: ["2027 NFL schedule", "NFL division games", "NFL schedule formula", "NFL rotation"],
    featured: false,
    seoTitle: "2027 NFL Division Matchups and Schedule Rotation",
    seoDescription: "How NFL division matchups are set for 2027, how the schedule rotates across the league, and where to check the official matchups when released.",
    publishedAt: "2027-01-12T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com: Schedules", url: "https://www.nfl.com/schedules/" },
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
    ],
    body: `Each NFL team plays its three division rivals twice a season, once at home and once away. That makes six division games out of 17. The other 11 games depend on a rotation that changes each year, so the full 2027 schedule will differ from the 2026 schedule even for the same teams.

## The division games

Division games are fixed by the structure of the league. A team plays each rival home and away, so every division race includes six head-to-head games. Because these games count twice in the tiebreakers, they often decide the division title.

## How the rest of the schedule rotates

The remaining games follow a rotation across the conferences and the divisions. Each team plays a set number of games against teams from other divisions in its conference and against teams from the other conference. The exact opponents are set by a published formula, which is explained in more detail in our [schedule formula article](/blog/afc-nfc-schedule-formula-explained).

## When the 2027 matchups are released

The NFL releases the full schedule in the spring, after the matchups are set. Until then, anything published as the 2027 schedule is a projection. Check the official NFL schedule before you plan around a specific game.

## Where to check

Once the schedule is released, the [NFL schedule](/nfl/schedule) on superbowl.gg shows each game and kickoff time, and the [team pages](/nfl/teams) show each team's opponents.

## An example of a division schedule

Take a hypothetical four-team division. Each team plays the other three twice, once at home and once away, which makes six division games. The schedule then adds 11 more games against teams from other divisions, chosen by the rotation. Those 11 games can include two games against a division in the same conference and games against a division in the other conference, depending on the year.

The rotation is designed so that every team plays a balanced set of opponents over several seasons. A team may face a strong division one year and a weaker one the next, which is one reason schedule strength changes from year to year. The formula is fixed, but the specific opponents change.

## Why the division games decide so much

Because division games count twice in the standings and the tiebreakers, they often decide the title. A team that wins its six division games has a strong position, while a team that loses two of them may need help from its rivals. Check the division standings during the season to see how the head-to-head results stack up.

## Where to check the official schedule

The NFL publishes the full schedule in the spring, after the matchups are set. Until then, the best source is the official NFL announcement. Once the schedule is out, the [NFL schedule](/nfl/schedule) on superbowl.gg shows every game, and the [team pages](/nfl/teams) list each team's opponents.

## Why the schedule matters for playoff planning

The schedule shapes how a team builds its roster and plans its season. A team with a hard early stretch may need to win the division games it can control, and a team with a soft late stretch may be able to rest its starters. Fans who understand the schedule can predict some of the big swings in the standings before they happen.

For planning purposes, check the division games first, then the rest of the schedule. The [playoff picture](/nfl/playoffs) shows how each team's remaining games change its chance, and the [playoff predictor](/nfl/playoff-predictor) lets you test a schedule once it is set.

## Key takeaways

- Division rivals play each other twice, for six division games in a 17-game season.
- The other 11 games rotate each year, so the 2027 schedule will differ from 2026.
- Division games count twice in the tiebreakers.
- Check the official NFL release for the 2027 matchups in the spring.

## FAQ

### How many games does a team play against its division?

Six: home and away against each of its three division rivals.

### Why does the schedule change each year?

The non-division games rotate on a published formula, so teams face different opponents each season.

### When will the 2027 schedule be released?

The NFL releases its schedule in the spring. Check the official NFL announcement for the date.`,
  },
  {
    slug: "rooney-rule-nfl-head-coach-hiring-explained",
    title: "The Rooney Rule: How NFL Head Coach Interviews Work",
    excerpt: "The Rooney Rule requires NFL teams to interview minority candidates for head coach openings. Here is what the rule requires, how it works in practice and what it does not guarantee.",
    category: "NFL Business",
    tags: ["Rooney Rule", "NFL head coach", "NFL hiring", "NFL diversity"],
    featured: false,
    seoTitle: "The Rooney Rule Explained: NFL Coach Interviews",
    seoDescription: "What the Rooney Rule requires in NFL head coach hiring, how interviews are arranged, and what the rule does and does not guarantee.",
    publishedAt: "2027-01-13T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com", url: "https://www.nfl.com/" },
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
    ],
    body: `The Rooney Rule is an NFL policy that requires teams to interview at least one minority candidate for head coach openings. It was introduced in 2003 and has since been extended to other front-office and coaching positions. The rule sets a minimum for interviews, not for hiring, so it does not decide who gets the job.

## What the rule requires

When a team has a head coach opening, it must interview at least one qualified minority candidate. The rule does not require the team to hire that candidate, and it does not set a quota. It is a process rule, meant to make sure qualified candidates get a meeting.

## How it works in practice

Teams usually interview several candidates, and the list often includes both internal and external options. The Rooney Rule sets a floor for the interview list, so a team can interview more candidates if it wants to. The NFL oversees the process and can review how a team followed the rule.

## What the rule does not guarantee

The rule does not guarantee a hire, a promotion or a particular level of job. Teams still choose the coach they think is best. The policy aims to widen the pool of candidates, which is the reason it is discussed each time a coaching search begins.

## Following the hiring cycle

Coaching searches follow the regular season, so the timing ties into [Black Monday](/blog/black-monday-nfl-coaching-changes-explained) and the weeks after. Follow team pages and the [NFL news](/nfl/news) for updates on each search.

## Where the rule came from

The Rooney Rule is named after Dan Rooney, the former chairman of the Pittsburgh Steelers, who led a league committee on diversity in hiring. The committee recommended the policy in 2002, and the rule took effect for the 2003 season. Its goal was to make sure that qualified minority candidates were considered for head coach openings, not to set a hiring target.

Since then, the rule has been extended to other positions, including some front-office and coordinator roles. The details have changed over time, so check the current NFL policy when a specific search is in the news.

## How the process looks in practice

When a head coach opening arises, the team typically lists its candidates and schedules interviews. Under the rule, at least one of those interviews must be with a qualified minority candidate. The interview can be short or long, and it does not have to lead to an offer. Teams often interview several candidates from different backgrounds, and the final decision rests with the club's leadership.

## What the rule does not do

The rule does not guarantee a hire, a promotion or a particular job. It also does not measure how fairly a search was run. Critics argue that the interview requirement can be met without real consideration, and supporters argue that it has widened the pool. Both views are part of the public debate, which is why the rule is discussed whenever a search begins.

## Following searches on superbowl.gg

The [team pages](/nfl/teams) show each team's current coach, and the [NFL news](/nfl/news) section covers searches as reports come in. Black Monday, which begins the search season, is covered in our [Black Monday guide](/blog/black-monday-nfl-coaching-changes-explained).

## The debate around the rule

Supporters of the Rooney Rule say it has widened the pool of candidates and given qualified coaches a chance to interview. Critics say an interview requirement is not the same as a fair search, and they point to cases where candidates were interviewed without real consideration. The debate is ongoing, and it comes up whenever a search attracts attention.

Both sides agree that the outcome depends on the teams, not on the rule. The rule sets a minimum for the process. Whether a search is thorough or not is a question for the team and the league, and fans can judge each case on the evidence reported at the time.

## Key takeaways

- The Rooney Rule requires teams to interview at least one minority candidate for head coach openings.
- It sets an interview requirement, not a hiring quota.
- The NFL oversees how teams follow the process.
- Check the [NFL news](/nfl/news) and [team pages](/nfl/teams) during coaching searches.

## FAQ

### Does the Rooney Rule require hiring a minority coach?

No. It requires an interview, not a hire.

### When did the Rooney Rule start?

In 2003.

### Does the rule apply only to head coaches?

It began with head coach openings and has been extended to other positions. Check the current NFL policy for the full list.`,
  },
  {
    slug: "how-nfl-playoff-games-are-broadcast",
    title: "How NFL Playoff Games Are Broadcast: Networks, Streaming and Local Coverage",
    excerpt: "NFL playoff games air on several networks and streaming services. Here is how the broadcast schedule works, why games move between channels and how to check which one is showing your game.",
    category: "Schedule and TV",
    tags: ["NFL playoff TV", "NFL broadcast", "NFL streaming", "NFL TV schedule"],
    featured: false,
    seoTitle: "How NFL Playoff Games Are Broadcast: TV and Streaming",
    seoDescription: "How NFL playoff games are split between networks and streaming services, why a game can move channels, and where to check the broadcaster for each game.",
    publishedAt: "2027-01-14T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com", url: "https://www.nfl.com/" },
      { title: "NFL.com: Schedules", url: "https://www.nfl.com/schedules/" },
    ],
    body: `NFL playoff games are split across broadcast networks, cable channels and streaming services. The split is set by the NFL's media deals, and it can change from one round to the next. A game may be on broadcast television in one market and on a streaming service in another, so the broadcaster for each game is worth checking.

## Who carries the games

The NFL's partners in the US include broadcast networks, cable networks and streaming services. Each partner gets a set of games, and the schedule is built so that the big matchups are spread across the partners. A game can move to a different channel when the schedule is set, especially if the result of a previous game changes the matchups.

## How local coverage works

In each market, the local broadcast station often carries the game featuring its home team, and a national window may carry the other games. Local coverage depends on the market and the game, so check the listing for your area.

## Checking the channel for your game

Our [TV schedule](/nfl/tv-schedule) lists each game with its broadcaster and kickoff time. The [NFL schedule](/nfl/schedule) gives the full list, and the official NFL site confirms the final listings.

## How to find the channel on game day

On game day, start with the [TV schedule](/nfl/tv-schedule), which lists each game with its broadcaster and kickoff time. Check the listing again an hour before kickoff, because a late change is possible. Then confirm that your own provider carries the channel, whether that is a cable package, a streaming service or an antenna for local stations.

If a game is on a streaming service, check that your account is active and that the app is up to date. Many fans miss the start of a game because they are signing in during the first quarter. A short check before kickoff avoids that problem.

## Why a game can move

The NFL and its broadcasters can move a game to a different window or channel when the playoff field is known. A result from the final week can also change which matchup is most important for a national audience. Those changes are part of the schedule process, and the official listing is always the most reliable source.

## Following the game without the broadcast

If you cannot watch a game, the [scores page](/nfl/scores) and the game center show the live score, the box score and the stats as the game goes. Use them to follow the playoffs while you wait for the recording or the highlights.

## Why some games are on local television

Local coverage varies by market. In some cities, the local station carries the game that features the home team, while the national window carries the other games. That is why a fan in one city can see a game that is unavailable in another. The local listing is the most reliable guide for any game in your area.

For national games, the listing shows the network and the channel number. Check the channel guide for your provider before kickoff, because channel numbers differ between providers and regions.

## Checking a game in four steps

First, look up the game on the [TV schedule](/nfl/tv-schedule) and note the network. Second, check whether that network is available on your provider, including any streaming app it uses. Third, confirm the kickoff time for your time zone on the [schedule](/nfl/schedule). Fourth, set a reminder for ten minutes before kickoff, so you have time to sign in if the game is on a streaming service.

## Key takeaways

- Playoff games are split across networks, cable channels and streaming services.
- A game can change channel when the matchups are set.
- Local coverage depends on the market and the game.
- Check the [TV schedule](/nfl/tv-schedule) for the broadcaster of each game.

## FAQ

### Do all playoff games air on broadcast TV?

No. Some games are on cable or streaming services.

### Why did a game move to a different channel?

Schedules are set from the matchups and the media deals, so a game can move once the teams are known.

### Where can I see the kickoff time for a game?

On the [NFL schedule](/nfl/schedule), in Eastern Time.`,
  },
  {
    slug: "super-bowl-pool-at-work-without-handling-money",
    title: "How to Run a Super Bowl Pool at Work Without Handling Money",
    excerpt: "An office Super Bowl pool is a popular way to add fun to game day. Here is how to run one with free squares or a prop sheet, without collecting or paying out money.",
    category: "Super Bowl Guide",
    tags: ["Super Bowl pool", "office pool", "Super Bowl squares", "prop bets"],
    featured: false,
    seoTitle: "Super Bowl Pool at Work: Free Squares and Props",
    seoDescription: "How to run a Super Bowl pool at work with free squares or a printable prop sheet, without collecting or paying out money, and what rules to check first.",
    publishedAt: "2027-01-15T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL.com", url: "https://www.nfl.com/" },
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
    ],
    body: `An office Super Bowl pool is a simple way to get a team talking before kickoff. The safest version uses no money at all: a free squares grid, a printable prop sheet or a bracket with bragging rights. Superbowl.gg does not handle money between players, and the rules for any wager depend on where you live and on your employer's policies.

## Option 1: Free squares

Squares work well in an office. Each person picks a square on a grid, and the last digit of each team's score at the end of each quarter picks the winner. Our [squares page](/super-bowl/squares) generates a printable grid, and you can fill it in as people join. Keep the prizes to small, agreed-on items or bragging rights.

## Option 2: A prop sheet

A prop sheet asks yes-or-no questions about the game, such as whether the first score will be a touchdown. It works without any money and keeps people engaged through the whole game. Our [prop bets page](/super-bowl/prop-bets) has a printable sheet.

## Option 3: A bracket or pool

Some offices run a short pool on the playoffs leading to the Super Bowl. Points and bragging rights are enough to keep people involved.

## Before you start

Check your employer's policy on office pools, since some companies do not allow them. Rules for any wager vary by country and state, and this article is general information, not legal advice.

## Setting up squares step by step

Create a 10 by 10 grid, label the top row with one team's score digits and the left column with the other team's. Each person picks a square and writes their name in it. Once every square is taken, draw the digits at random, so no one can choose a favorable row. Then the score at the end of each quarter decides the winner: the last digit of each team's score picks the square.

Our [squares page](/super-bowl/squares) generates a printable grid, which saves time and avoids arguments over the layout. You can use it for the whole office in one sheet, and you can print a copy for each quarter if you want to track the results on paper.

## Making the pool fair and clear

Publish the rules in one place before the game. Include who wins each quarter, how the final score is used and what happens if a result is disputed. Keep the prize small or skip it. A pool with bragging rights and a trophy for the winner works well at work.

## Prop sheets as an alternative

If squares are not a good fit, use the [prop bets page](/super-bowl/prop-bets). Each question has a yes or no answer, so the scoring is simple. You can run the sheet on paper or share the printable version by email, and it keeps people involved through the whole game.

## Keeping the pool fun and low-key

An office pool works best when it is light. Keep the rules short, give the results to everyone at the end of each quarter and avoid arguments by publishing the scoring rules in advance. A small trophy or a shared snack for the winner keeps the game social without any money changing hands.

If a colleague asks whether the pool involves money, the simple answer is that it is for fun and bragging rights only. Keep it that way, and check your employer's policy if you are unsure.

## A squares example

Suppose the grid's top row has the digits 0 to 9 in random order, and the left column has the same for the other team. At the end of the first quarter the score is 17 to 10. The last digit of the first team's score is 7 and the last digit of the second team's is 0. The person whose square sits where column 7 meets row 0 wins that quarter. The same logic applies to each quarter, so every entry has a chance to win at least once.

## Key takeaways

- Free squares and printable prop sheets run without money.
- Use the [squares page](/super-bowl/squares) or the [prop bets page](/super-bowl/prop-bets).
- Check your employer's policy before running a pool.
- Rules for any wager vary by country and state.

## FAQ

### Can I run a Super Bowl pool without collecting money?

Yes. Free squares, prop sheets and bragging rights work well.

### What is a prop sheet?

A list of yes-or-no questions about the game, with points for each correct answer.

### Is this legal advice?

No. Check your local rules and your employer's policy.`,
  },
  {
    slug: "what-is-nfl-franchise-tag-explained",
    title: "What Is the NFL Franchise Tag? How Teams Keep Key Players",
    excerpt: "The franchise tag lets an NFL team keep a player for one more season at a set salary. Here is how the tag works, why teams use it and what it costs.",
    category: "NFL Business",
    tags: ["NFL franchise tag", "NFL contracts", "free agency", "NFL salary cap"],
    featured: false,
    seoTitle: "What Is the NFL Franchise Tag and How It Works",
    seoDescription: "How the NFL franchise tag works: what it does, how the tag salary is set from the top salaries at a position, and why teams use it before free agency.",
    publishedAt: "2027-01-16T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations", url: "https://operations.nfl.com/" },
      { title: "NFL.com", url: "https://www.nfl.com/" },
    ],
    body: `The franchise tag lets an NFL team keep one of its own players for one more season. The team pays a one-year salary set by a formula in the collective bargaining agreement, and the player's contract runs for that year. The tag is used before free agency, when a team wants more time to sign a key player to a long-term deal.

## How the tag works

A team can use the tag once per player in a given window, and the player has to be on the roster at that time. The tag salary depends on the type of tag and is based on the salaries of the top players at the same position. The exact formula is set by the league's agreement with the players.

## Why teams use it

Teams use the tag to keep a player who would otherwise become a free agent, while they negotiate a longer deal. It can also give the team a year to see how a player develops. A player can sign a long-term deal with the team at any point during the tag period.

## What it costs

The tag adds a one-year salary to the team's salary cap. Teams weigh that cost against the value of keeping the player, and against the cost of letting him leave for nothing.

## Following the offseason

Free agency and tag decisions are covered on the [team pages](/nfl/teams) and in the [NFL news](/nfl/news). Check both during the offseason for the latest changes.

## An example of how the tag changes timing

Imagine a hypothetical team with a star defensive player whose contract ends after the season. The team wants more time to negotiate a long-term deal, so it places the franchise tag on him. He stays with the team for one more season at the tag salary. The team can still sign him to a longer deal before the tag period ends, and if it does not, he will be a free agent the following year.

The tag changes the timing of the negotiation. Without it, the player could test the market in free agency. With it, the team controls the next year and can plan the roster around him. The trade-off is that the team pays the one-year salary and the player does not get the market rate for a long contract until he signs.

## Tag types and the cap

The NFL uses different tag types, and each has its own salary rule. The tag salary is linked to the top salaries at the player's position, so a tag at a position with high salaries costs more. The tag counts against the salary cap, which is why teams check their cap room before using it.

## Following the offseason on superbowl.gg

Tag decisions appear on the [team pages](/nfl/teams) when the team announces them, and the [NFL news](/nfl/news) section covers the broader free-agency market. Check both during the offseason for the latest moves.

## Why the tag can be controversial

Players and their agents sometimes see the tag as a way to keep a player below his market value for another year. Teams see it as a tool to keep a key player while they negotiate. The debate is part of the collective bargaining relationship between the league and the players, and it comes up each time a major player is tagged.

Fans can follow the debate by reading both sides in the [NFL news](/nfl/news) and by checking the contract details on each team's page once a deal is signed.

## Key takeaways

- The franchise tag keeps a player for one more season at a set salary.
- The tag salary is based on the top salaries at the same position.
- Teams use it to keep time for a long-term deal before free agency.
- Follow tag decisions on the [team pages](/nfl/teams) and in the [NFL news](/nfl/news).

## FAQ

### Does the franchise tag lock a player forever?

No. It keeps him for one season, and the team can then sign him to a longer deal.

### Who sets the tag salary?

The formula is set in the collective bargaining agreement between the league and the players.

### Can a player refuse the tag?

A tagged player can decline a long-term deal and play on the one-year tag salary. While the tag applies, he cannot negotiate with other teams.`,
  },
  {
    slug: "nfl-playoff-challenge-formats-explained",
    title: "NFL Playoff Challenge Formats Explained: Points, Rounds and Scoring",
    excerpt: "A playoff challenge asks you to pick every winner in the NFL playoffs. Here is how the common scoring formats work and how to compare them before you join one.",
    category: "Pools and Games",
    tags: ["NFL playoff challenge", "playoff pool", "playoff picks", "NFL scoring"],
    featured: false,
    seoTitle: "NFL Playoff Challenge Formats and Scoring Explained",
    seoDescription: "How NFL playoff challenge games work: picking every winner, round-based scoring, and the common formats for points, bonuses and tiebreakers.",
    publishedAt: "2027-01-17T12:00:00.000Z",
    sourceLinks: [
      { title: "NFL Football Operations: The NFL Playoffs", url: "https://operations.nfl.com/the-game/the-nfl-playoffs/" },
      { title: "NFL.com", url: "https://www.nfl.com/" },
    ],
    body: `A playoff challenge asks players to pick the winner of every NFL playoff game before the first kickoff. Points are awarded for each correct pick, usually with more points for later rounds. Challenges vary in how they score upsets, how they break ties and whether picks can be changed during the playoffs.

## How a challenge works

Each player makes picks for every playoff game, including the Super Bowl. Points come from the correct picks, and the leader at the end of the playoffs wins. Some challenges let a player pick the score of the Super Bowl as a tiebreaker.

## Common scoring formats

Round-based scoring gives more points for each later round, which rewards players who predict the late games correctly. Upset bonuses give extra points when an underdog wins. Some challenges subtract points for wrong picks, while others only add points for correct picks.

## What to compare before joining

Check how the challenge scores a round, whether upsets count extra and how ties are broken. Also check whether picks lock before each game or before the round starts.

## Running a challenge with friends

Our [pools page](/pools) lets you create a bracket pool, invite friends with a link and track the scores. A bracket pool is the closest format to a playoff challenge, and it works well for a small group.

## A scoring example

Here is a hypothetical scoring system. Each correct pick is worth one point in the Wild Card round, two points in the Divisional round, three points in the Conference Championships and four points for the Super Bowl winner. A player who picks 9 of 11 games correctly across the first three rounds and the Super Bowl winner gets a score that depends on which games they got right, not just the number.

The example shows why round-based scoring matters. A player who picks the late games correctly earns more points than one who gets all the early games right and misses the final weekend. Check the scoring table before you join, because the same record can produce a very different score under another system.

## Upset bonuses and tiebreakers

An upset bonus gives extra points when a lower seed wins. It rewards players who spot the underdog, and it can change the leaderboard quickly. Tiebreakers settle equal scores, and a common method is to guess the total points in the Super Bowl and use the closest guess to break the tie.

## Running a challenge on superbowl.gg

A bracket pool on our [pools page](/pools) works like a playoff challenge. Set the points for each round, invite friends with a link and track the scores as the playoffs go on. Keep the scoring table short, so everyone can follow it.

## Choosing between a challenge and a bracket pool

A challenge asks players to pick every playoff winner, and it often rewards depth of knowledge about the late rounds. A bracket pool is similar, but it usually fills in the whole playoff bracket before the first game and scores each round. The two formats are close, and the choice depends on whether the group wants a single entry or a shared bracket.

Whichever format you pick, decide the scoring and the lock time in advance. A challenge with unclear rules can split a group, while a clear scoring table keeps the leaderboard fair until the Super Bowl.

## Scoring for an unlikely result

Upsets are the part of a challenge that separates players most. Suppose a lower seed wins a game that most players picked the other way, and the challenge awards a bonus of two points for an upset in the first round. A player who picked the underdog earns the bonus, while the players who picked the favorite lose points for that game. A single upset can reorder the top of the leaderboard, which is why the upset rule is one of the first things to check before you join.

## Key takeaways

- A playoff challenge asks you to pick every winner before the playoffs start.
- Round-based scoring gives more points for later games.
- Compare upset bonuses, tiebreakers and pick locks before you join.
- Start a bracket pool on the [pools page](/pools).

## FAQ

### Do I have to pick every playoff game?

Usually yes. Some challenges score partial brackets, so check the rules.

### What is an upset bonus?

Extra points when a lower seed or underdog wins a game.

### Can I run a challenge with friends?

Yes. A bracket pool on the [pools page](/pools) works well for a small group.`,
  },
];
