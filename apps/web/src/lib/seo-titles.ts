/** Join title parts, dropping trailing (least important) parts until it fits Google's ~60-character display. */
export function fitTitle(parts: Array<string | null | undefined | false>, max = 62): string {
  const kept = parts.filter((part): part is string => Boolean(part));
  while (kept.join("").length > max && kept.length > 1) kept.pop();
  return kept.join("");
}

/** Trim a meta description to ~158 characters on a word boundary. */
export function fitDescription(text: string, max = 158): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/[\s,.;:–-]+\S*$/, "")}…`;
}

export function easternDay(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}
