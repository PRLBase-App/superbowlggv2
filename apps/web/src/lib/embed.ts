export type EmbedTheme = "light" | "dark";
export type EmbedWidgetType = "live-scores" | "game" | "standings" | "playoff-odds" | "super-bowl-odds";
export type EmbedConference = "AFC" | "NFC" | "ALL";
export type EmbedScoresMode = "live" | "all";

export function parseEmbedTheme(value?: string | null): EmbedTheme {
  return value === "dark" ? "dark" : "light";
}

export function parseEmbedLimit(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export function parseEmbedConference(value?: string | null): EmbedConference {
  const upper = (value ?? "").trim().toUpperCase();
  if (upper === "AFC" || upper === "NFC") return upper;
  return "ALL";
}

export function parseEmbedScoresMode(value?: string | null): EmbedScoresMode {
  return value === "live" ? "live" : "all";
}

export interface BuildEmbedUrlOptions {
  widget: EmbedWidgetType;
  theme?: EmbedTheme;
  limit?: number;
  conf?: EmbedConference;
  gameId?: string;
  mode?: EmbedScoresMode;
  baseUrl?: string;
  /** SBGG+ widget license key: unbranded on the licensed domains. */
  licenseKey?: string;
}

/* ---------- SBGG+ widget license ---------- */

export const MAX_LICENSE_DOMAINS = 3;
/** Public license id in embed URLs (?key=…). */
export const EMBED_LICENSE_KEY = /^[A-Za-z0-9_-]{16,32}$/;

/** Two-label public suffixes ("co.uk", "com.br") a license may not claim as a whole. */
const SHARED_SECOND_LEVEL = new Set(["ac", "co", "com", "edu", "gov", "ltd", "me", "net", "nom", "or", "org", "plc", "sch"]);

/**
 * Turns what a member types ("https://www.Example.com/blog", "*.example.com", "bücher.de") into the hostname a
 * license covers ("example.com", "xn--bcher-kva.de"), or null when it cannot be licensed.
 */
export function normalizeLicenseDomain(input: string): string | null {
  const raw = input.trim().toLowerCase().replace(/^\*\./, "");
  if (!raw || raw.length > 260) return null;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(raw) ? raw : `https://${raw}`).hostname;
  } catch {
    return null;
  }
  host = host.replace(/\.$/, "").replace(/^www\./, "");
  const labels = host.split(".");
  if (labels.length < 2 || host.length > 253) return null;
  if (!labels.every((label) => /^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(label))) return null;
  if (/^\d+$/.test(labels.at(-1)!)) return null; // IP addresses
  if (labels.length === 2 && SHARED_SECOND_LEVEL.has(labels[0]!)) return null;
  if (host === "superbowl.gg" || host.endsWith(".superbowl.gg")) return null;
  return host;
}

/** A licensed domain covers itself and every subdomain. */
export function licensedHost(host: string, domains: readonly string[]): boolean {
  const value = host.trim().toLowerCase().replace(/\.$/, "");
  return Boolean(value) && domains.some((domain) => value === domain || value.endsWith(`.${domain}`));
}

export function parseEmbedAccent(value?: string | null): string | null {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
}

/** Readable text color on top of an accent (buttons and badges use it). */
export function accentForeground(accent: string): string {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(accent.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.36 ? "#131520" : "#ffffff";
}

/**
 * Runs first inside a licensed widget: drops the superbowl.gg branding only when the page that frames it is on a
 * licensed domain (or superbowl.gg itself, for previews). The HTML is the same for every site, so edge caches stay
 * correct; a site that blocks scripts in the frame keeps the branding.
 */
export function embedLicenseScript(domains: readonly string[]): string {
  const list = JSON.stringify(domains).replace(/</g, "\\u003c");
  return `(function(){try{if(window.top===window.self)return;var d=${list},o=location.hostname,p="",a=location.ancestorOrigins;if(a&&a.length)p=new URL(a[0]).hostname;else if(document.referrer)p=new URL(document.referrer).hostname;p=p.toLowerCase();if(p&&(p===o||d.some(function(x){return p===x||p.slice(-x.length-1)==="."+x})))document.documentElement.setAttribute("data-embed-licensed","")}catch(e){}})();`;
}

export function buildEmbedUrl(opts: BuildEmbedUrlOptions): string {
  const base = (opts.baseUrl ?? "https://superbowl.gg").replace(/\/+$/, "");
  const params = new URLSearchParams();
  if (opts.theme) params.set("theme", opts.theme);

  let path = "/embed/live-scores";
  switch (opts.widget) {
    case "live-scores":
      path = "/embed/live-scores";
      if (opts.limit) params.set("limit", String(opts.limit));
      if (opts.mode) params.set("mode", opts.mode);
      break;
    case "game":
      path = `/embed/game/${encodeURIComponent(opts.gameId || "latest")}`;
      break;
    case "standings":
      path = "/embed/standings";
      if (opts.conf) params.set("conf", opts.conf);
      if (opts.limit) params.set("limit", String(opts.limit));
      break;
    case "playoff-odds":
      path = "/embed/playoff-odds";
      if (opts.conf) params.set("conf", opts.conf);
      if (opts.limit) params.set("limit", String(opts.limit));
      break;
    case "super-bowl-odds":
      path = "/embed/super-bowl-odds";
      if (opts.limit) params.set("limit", String(opts.limit));
      break;
  }

  if (opts.licenseKey) params.set("key", opts.licenseKey);
  const query = params.toString();
  return `${base}${path}${query ? `?${query}` : ""}`;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildEmbedSnippet(opts: BuildEmbedUrlOptions & { width?: string; height?: number }): {
  src: string;
  attributionHref: string;
  attributionLabel: string;
  html: string;
} {
  const base = (opts.baseUrl ?? "https://superbowl.gg").replace(/\/+$/, "");
  const src = buildEmbedUrl({ ...opts, baseUrl: base });
  const width = opts.width ?? "100%";
  const defaultHeights: Record<EmbedWidgetType, number> = {
    "live-scores": 420,
    game: 290,
    standings: 430,
    "playoff-odds": 420,
    "super-bowl-odds": 400,
  };
  const height = opts.height ?? defaultHeights[opts.widget];

  const metaByWidget: Record<EmbedWidgetType, { title: string; path: string; label: string }> = {
    "live-scores": {
      title: "Live NFL Scores & Odds by Superbowl.gg",
      path: "/nfl/scores",
      label: "Live NFL Scores & Odds on Superbowl.gg",
    },
    game: {
      title: "Live NFL Game Tracker by Superbowl.gg",
      path: opts.gameId ? `/games/${encodeURIComponent(opts.gameId)}` : "/nfl/scores",
      label: "Live Game Center & Odds on Superbowl.gg",
    },
    standings: {
      title: "2026 NFL Standings by Superbowl.gg",
      path: "/nfl/standings",
      label: "2026 NFL Standings & Playoff Odds on Superbowl.gg",
    },
    "playoff-odds": {
      title: "2026 NFL Playoff Odds by Superbowl.gg",
      path: "/nfl/playoffs",
      label: "2026 NFL Playoff Picture & Odds on Superbowl.gg",
    },
    "super-bowl-odds": {
      title: "Super Bowl LXI Odds by Superbowl.gg",
      path: "/super-bowl/odds",
      label: "Super Bowl LXI Odds on Superbowl.gg",
    },
  };

  const meta = metaByWidget[opts.widget];
  const attributionHref = `${base}${meta.path}`;
  const attributionLabel = meta.label;
  const iframe = `<iframe src="${escapeHtmlAttr(src)}" title="${escapeHtmlAttr(meta.title)}" width="${escapeHtmlAttr(width)}" height="${height}" style="border:0;border-radius:16px;overflow:hidden;width:100%;max-width:680px;" loading="lazy"></iframe>`;
  // Licensed widgets (SBGG+) come without the attribution line.
  const html = opts.licenseKey
    ? iframe
    : [iframe, `<p style="margin:6px 0 0;font:12px/1.4 system-ui,sans-serif;color:#64748b;">Powered by <a href="${escapeHtmlAttr(attributionHref)}" target="_blank" rel="noopener">${attributionLabel}</a></p>`].join("\n");

  return { src, attributionHref, attributionLabel, html };
}
