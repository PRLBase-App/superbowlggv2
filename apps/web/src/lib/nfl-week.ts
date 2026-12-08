/** Regular-season week URLs accept only bounded integer identifiers. */
export function parseNflWeek(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const week = Number(value);
  return Number.isSafeInteger(week) && week >= 1 && week <= 18 ? week : null;
}

type WeekLinkLabels = { week: (week: number) => string; predictions: string; odds: string; schedule: string };

const ENGLISH_LABELS: WeekLinkLabels = { week: (week) => "Week " + week, predictions: "Week predictions", odds: "NFL odds", schedule: "NFL schedule" };

export function nflWeekLinks(week: number, labels: WeekLinkLabels = ENGLISH_LABELS) {
  return [
    ...(week > 1 ? [{ href: "/nfl/week/" + (week - 1), label: labels.week(week - 1) }] : []),
    { href: "/nfl/week/" + week + "/predictions", label: labels.predictions },
    { href: "/nfl/odds", label: labels.odds },
    { href: "/nfl/schedule", label: labels.schedule },
    ...(week < 18 ? [{ href: "/nfl/week/" + (week + 1), label: labels.week(week + 1) }] : []),
  ];
}
