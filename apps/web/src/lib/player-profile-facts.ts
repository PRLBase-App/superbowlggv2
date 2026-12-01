/** Render observations, never infer a height unit from an ambiguous legacy number. */
export function observedProfileHeight(value: string | null): string | null {
  const text = value?.trim();
  if (!text) return null;
  const footInch = /^[4-8]\s*(?:-|['′])\s*(?:[0-9]|0[0-9]|1[01])\s*(?:["″])?$/.test(text);
  const withUnit = /^(?:\d+(?:\.\d+)?|\.\d+)\s*(?:cm|m|in|inches|ft|feet)$/i.test(text) && Number.parseFloat(text) > 0;
  return footInch || withUnit ? text : null;
}

/** Team-unit descriptors are not evidence of active/injured roster status. */
/** NFL roster status codes (e.g. "A01") as nflverse publishes them, in plain words. */
const ROSTER_CODES: Record<string, string> = {
  A: "Active", R: "Reserve", P: "Practice squad", I: "Inactive", E: "Exempt", N: "Non-football injury", S: "Suspended", U: "Unsigned", W: "Waived",
};

export function observedRosterStatus(value: string | null): string | null {
  const text = value?.trim();
  if (!text || /^(?:offense|defense|special[ _-]?teams)$/i.test(text)) return null;
  const code = /^([A-Z])\d{2}$/.exec(text);
  if (code) return ROSTER_CODES[code[1]!] ?? text;
  return text;
}
