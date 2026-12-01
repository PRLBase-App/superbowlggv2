import { z } from "zod";

export const editorialSubmissionSchema = z.object({
  agent: z.literal("agy"),
  evidenceVersion: z.string().regex(/^[0-9a-f]{64}$/),
  title: z.string().trim().min(15).max(140),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(8).max(100),
  excerpt: z.string().trim().min(40).max(320),
  body: z.string().trim().min(400).max(100_000),
  tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  sourceLinks: z.array(z.object({ title: z.string().trim().min(2).max(160), url: z.string().url() })).min(2).max(20),
});

export type EditorialSubmission = z.infer<typeof editorialSubmissionSchema>;
export type EvidenceBundle = {
  gameId: string;
  status: string;
  boxScoreAvailable: boolean;
  playsAvailable: boolean;
  teams: { home: { name: string; slug: string }; away: { name: string; slug: string } };
  sources: { title: string; url: string }[];
  facts: { id: string; value: string | number }[];
};

/** New jobs use AGY exclusively, with at most three provider attempts. */
export function editorialClaimAllowed(status: string, attempts: number, agent: string | undefined): boolean {
  return agent === "agy" && attempts < 3 && (status === "PENDING" || status === "RETRY");
}

/** Numeric claims must cite evidence on the same line and match a cited value. */
export function validateEditorialSubmission(input: EditorialSubmission, bundle: EvidenceBundle, type: string): string[] {
  const errors: string[] = [];
  const prose = input.body.replace(/\[\[E:[A-Za-z0-9_.:-]+\]\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "");
  if ((prose.match(/\b[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*\b/gu) ?? []).length > 750) errors.push("Article exceeds the 750-word editorial limit");
  if (type === "PREVIEW" && /(?:box[- ]?scores?|play[- ]by[- ]play).{0,100}(?:unavailable|missing|not yet|not available)/i.test(input.body)) {
    errors.push("Preview should not discuss absent postgame data");
  }
  if (type === "RECAP" && (bundle.status !== "FINAL" || !(bundle.boxScoreAvailable || bundle.playsAvailable))) errors.push("Recap evidence is incomplete");
  if (!input.body.includes(`](/games/${bundle.gameId})`)) errors.push("The canonical game center must be linked");
  if (!input.body.includes(`](/nfl/teams/${bundle.teams.home.slug})`) || !input.body.includes(`](/nfl/teams/${bundle.teams.away.slug})`)) errors.push("Both team pages must be linked");
  const sourceUrls = new Set(bundle.sources.map((source) => source.url));
  for (const source of input.sourceLinks) if (!sourceUrls.has(source.url)) errors.push(`Source is outside the evidence bundle: ${source.url}`);
  const allowedInternal = new Set([
    `/games/${bundle.gameId}`,
    `/nfl/teams/${bundle.teams.home.slug}`,
    `/nfl/teams/${bundle.teams.away.slug}`,
    "/nfl/schedule", "/nfl/standings", "/responsible-gaming", "/affiliate-disclosure",
  ]);
  for (const match of input.body.matchAll(/\]\(([^)]+)\)/g)) {
    const href = match[1]!;
    if (href.startsWith("/")) {
      if (!allowedInternal.has(href)) errors.push(`Unverified internal link: ${href}`);
    } else if (!sourceUrls.has(href)) errors.push(`Unverified external link: ${href}`);
  }
  const evidence = new Map(bundle.facts.map((item) => [item.id, item.value]));
  for (const [index, line] of input.body.split(/\r?\n/).entries()) {
    const ids = [...line.matchAll(/\[\[E:([A-Za-z0-9_.:-]+)\]\]/g)].map((match) => match[1]!);
    for (const id of ids) if (!evidence.has(id)) errors.push(`Unknown evidence ID on line ${index + 1}: ${id}`);
    const prose = line.replace(/\]\(https?:\/\/[^)]+\)/g, "]").replace(/\]\(\/[^)]+\)/g, "]").replace(/\[\[E:[A-Za-z0-9_.:-]+\]\]/g, "");
    const numbers = [...prose.matchAll(/\b\d+(?:\.\d+)?\b/g)].map((match) => match[0]!);
    for (const number of numbers) {
      if (!ids.some((id) => {
        const value = evidence.get(id);
        if (value == null) return false;
        const text = String(value);
        // ISO timestamps place T beside the day/hour. Ordinary text keeps
        // word boundaries so a team name such as "49ers" cannot cite 49 points.
        const tokens = /^\d{4}-\d{2}-\d{2}T/.test(text)
          ? text.match(/\d+(?:\.\d+)?/g)
          : text.match(/\b\d+(?:\.\d+)?\b/g);
        return tokens?.includes(number) ?? false;
      })) errors.push(`Number ${number} on line ${index + 1} lacks matching evidence`);
    }
  }
  if (/\b(odds|betting|wager|market|draftkings|polymarket|kalshi)\b/i.test(input.body)) {
    if (!input.body.includes("/responsible-gaming")) errors.push("Responsible gaming disclosure is required");
    if (/\b(draftkings|affiliate|referral)\b/i.test(input.body) && !input.body.includes("/affiliate-disclosure")) errors.push("Affiliate disclosure is required");
  }
  return [...new Set(errors)];
}
