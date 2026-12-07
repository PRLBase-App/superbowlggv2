import type { Metadata } from "next";

/** Join title parts, dropping trailing (least important) parts until it fits Google's ~60-character display. */
export function fitTitle(parts: Array<string | null | undefined | false>, max = 62): string {
  const kept = parts.filter((part): part is string => Boolean(part));
  while (kept.join("").length > max && kept.length > 1) kept.pop();
  return kept.join("");
}

/** Remove trailing brand suffixes (" | Superbowl.gg", " - Superbowl.gg", " — Superbowl.gg") to save SERP title pixels. */
export function stripBrandSuffix(title: string): string {
  return title.replace(/\s*[|–—-]\s*superbowl\.gg\s*$/i, "").trim();
}

/** Trim a title cleanly on a word boundary when a single string exceeds `max`. */
function trimTitle(title: string, max = 62): string {
  if (title.length <= max) return title;
  return title.slice(0, max - 1).replace(/[\s,.;:–|-]+\S*$/, "").trim() || title.slice(0, max);
}

/** Trim a meta description to ~158 characters on a word boundary. */
export function fitDescription(text: string, max = 158): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/[\s,.;:–-]+\S*$/, "")}…`;
}

export function easternDay(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}

export interface PageMetadataOptions {
  title: string | Array<string | null | undefined | false>;
  description: string;
  canonical?: string;
  keywords?: string[];
  robots?: Metadata["robots"];
  openGraphType?: "website" | "article";
  openGraph?: Partial<NonNullable<Metadata["openGraph"]>>;
  twitter?: Partial<NonNullable<Metadata["twitter"]>>;
  alternates?: Metadata["alternates"];
  authors?: Metadata["authors"];
}

/**
 * Build consistent Next.js Metadata with SERP-fitted title & description,
 * canonical URL, and synchronized OpenGraph / Twitter cards.
 */
export function buildPageMetadata(opts: PageMetadataOptions): Metadata {
  const rawTitle = Array.isArray(opts.title)
    ? fitTitle(
        opts.title.map((part) => (typeof part === "string" ? stripBrandSuffix(part) : part)),
        62,
      )
    : trimTitle(stripBrandSuffix(opts.title), 62);
  const title = trimTitle(rawTitle, 62);
  const description = fitDescription(opts.description.trim(), 158);
  const alternates: Metadata["alternates"] | undefined =
    opts.alternates ?? (opts.canonical ? { canonical: opts.canonical } : undefined);

  return {
    title,
    description,
    ...(opts.keywords ? { keywords: opts.keywords } : {}),
    ...(opts.robots ? { robots: opts.robots } : {}),
    ...(opts.authors ? { authors: opts.authors } : {}),
    ...(alternates ? { alternates } : {}),
    openGraph: {
      type: opts.openGraphType ?? "website",
      siteName: "Superbowl.gg",
      ...(opts.canonical ? { url: opts.canonical } : {}),
      title,
      description,
      ...opts.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...opts.twitter,
    },
  };
}
