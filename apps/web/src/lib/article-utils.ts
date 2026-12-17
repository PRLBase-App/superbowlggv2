export interface ArticleSource {
  title: string;
  url: string;
}

const wordsPerMinute = 220;

export function articleWordCount(body: string): number {
  return body.match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export function articleReadingMinutes(body: string): number {
  return Math.max(1, Math.ceil(articleWordCount(body) / wordsPerMinute));
}

export function articleSources(value: unknown): ArticleSource[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((source) => {
    if (!source || Array.isArray(source) || typeof source !== "object") return [];
    const record = source as Record<string, unknown>;
    const title = record.title;
    const url = record.url;
    if (typeof title !== "string" || typeof url !== "string") return [];
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return [];
    } catch {
      return [];
    }
    return [{ title, url }];
  });
}

export function articleHeadings(body: string): { id: string; label: string }[] {
  const used = new Map<string, number>();
  return body.split("\n").flatMap((line) => {
    const match = /^##\s+(.+?)\s*$/.exec(line);
    if (!match) return [];
    const label = match[1]!.replace(/[*_`]/g, "").trim();
    const base = slugify(label) || "section";
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    return [{ id: count ? `${base}-${count + 1}` : base, label }];
  });
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export interface ArticleFaqItem {
  question: string;
  answer: string;
}

/** Plain text for schema and summaries: drops markdown links, emphasis and code markers. */
export function articlePlainText(markdown: string): string {
  return markdown
    .replace(/\[\[E:[^\]]*\]\]/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function sectionBounds(lines: string[], title: string): { start: number; end: number } | null {
  const wanted = title.trim().toLowerCase();
  const start = lines.findIndex((line) => {
    const match = /^##\s+(.+?)\s*$/.exec(line);
    return Boolean(match && match[1]!.replace(/[*_`]/g, "").trim().toLowerCase() === wanted);
  });
  if (start === -1) return null;
  const next = lines.findIndex((line, index) => index > start && /^##\s+/.test(line));
  return { start, end: next === -1 ? lines.length : next };
}

/** Bullet points under "## Key takeaways". Returns [] when the section is missing. */
export function articleKeyTakeaways(body: string): string[] {
  const lines = body.split("\n");
  const bounds = sectionBounds(lines, "Key takeaways");
  if (!bounds) return [];
  return lines
    .slice(bounds.start + 1, bounds.end)
    .flatMap((line) => {
      const match = /^\s*[-*]\s+(.+)$/.exec(line);
      return match ? [articlePlainText(match[1]!)] : [];
    })
    .filter(Boolean);
}

/** Questions ("### ...") and answers under "## FAQ". Answers are the paragraphs until the next question. */
export function articleFaq(body: string): ArticleFaqItem[] {
  const lines = body.split("\n");
  const bounds = sectionBounds(lines, "FAQ");
  if (!bounds) return [];
  const items: ArticleFaqItem[] = [];
  let current: ArticleFaqItem | null = null;
  for (const line of lines.slice(bounds.start + 1, bounds.end)) {
    const question = /^###\s+(.+?)\s*$/.exec(line);
    if (question) {
      current = { question: articlePlainText(question[1]!), answer: "" };
      items.push(current);
      continue;
    }
    if (current && line.trim()) current.answer = `${current.answer} ${line.trim()}`.trim();
  }
  return items
    .map((item) => ({ question: item.question, answer: articlePlainText(item.answer) }))
    .filter((item) => item.question && item.answer);
}

/** Body without the "## Key takeaways" block, which the page renders as its own box. */
export function stripKeyTakeaways(body: string): string {
  const lines = body.split("\n");
  const bounds = sectionBounds(lines, "Key takeaways");
  if (!bounds) return body;
  return [...lines.slice(0, bounds.start), ...lines.slice(bounds.end)].join("\n");
}
