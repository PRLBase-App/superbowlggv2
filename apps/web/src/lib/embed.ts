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
  const html = [
    `<iframe src="${escapeHtmlAttr(src)}" title="${escapeHtmlAttr(meta.title)}" width="${escapeHtmlAttr(width)}" height="${height}" style="border:0;border-radius:16px;overflow:hidden;width:100%;max-width:680px;" loading="lazy"></iframe>`,
    `<p style="margin:6px 0 0;font:12px/1.4 system-ui,sans-serif;color:#64748b;">Powered by <a href="${escapeHtmlAttr(attributionHref)}" target="_blank" rel="noopener">${attributionLabel}</a></p>`,
  ].join("\n");

  return { src, attributionHref, attributionLabel, html };
}
