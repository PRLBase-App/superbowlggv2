/** Regular-season week URLs accept only bounded integer identifiers. */
export function parseNflWeek(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const week = Number(value);
  return Number.isSafeInteger(week) && week >= 1 && week <= 18 ? week : null;
}

export function nflWeekLinks(week: number) {
  return [
    ...(week > 1 ? [{ href: "/nfl/week/" + (week - 1), label: "Week " + (week - 1) }] : []),
    { href: "/nfl/week/" + week + "/predictions", label: "Week predictions" },
    { href: "/nfl/odds", label: "NFL odds" },
    { href: "/nfl/schedule", label: "NFL schedule" },
    ...(week < 18 ? [{ href: "/nfl/week/" + (week + 1), label: "Week " + (week + 1) }] : []),
  ];
}
