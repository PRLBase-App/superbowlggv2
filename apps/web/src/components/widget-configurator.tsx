"use client";

import { useMemo, useState } from "react";
import { Check, Code2, Copy, ExternalLink, Moon, Radio, Sun } from "lucide-react";
import {
  buildEmbedSnippet,
  buildEmbedUrl,
  type EmbedConference,
  type EmbedScoresMode,
  type EmbedTheme,
  type EmbedWidgetType,
} from "@/lib/embed";

export interface WidgetGameOption {
  id: string;
  label: string;
  status: string;
}

const WIDGET_TABS: Array<{ id: EmbedWidgetType; label: string; description: string; live?: boolean }> = [
  {
    id: "live-scores",
    label: "Live NFL Scores",
    description: "Auto-polling 15s live scoreboard with clock, quarters & prediction market win %.",
    live: true,
  },
  {
    id: "game",
    label: "Single Live Game",
    description: "Embed one specific matchup with 20s live play/score updates & probability badge.",
    live: true,
  },
  {
    id: "standings",
    label: "NFL Standings",
    description: "AFC & NFC records, winning %, streaks and live playoff probabilities.",
  },
  {
    id: "playoff-odds",
    label: "Playoff Odds",
    description: "Market-implied playoff probabilities & Super Bowl % bars by conference.",
  },
  {
    id: "super-bowl-odds",
    label: "Super Bowl LXI Odds",
    description: "Live 2027 Super Bowl championship contenders ranked by implied probability.",
  },
];

const DEFAULT_HEIGHT: Record<EmbedWidgetType, number> = {
  "live-scores": 420,
  game: 290,
  standings: 430,
  "playoff-odds": 420,
  "super-bowl-odds": 400,
};

export function WidgetConfigurator({
  games,
  initialWidget = "live-scores",
  initialGameId,
  license = null,
}: {
  games: WidgetGameOption[];
  initialWidget?: EmbedWidgetType;
  initialGameId?: string;
  /** SBGG+ widget license with at least one domain: snippets can drop the branding. */
  license?: { key: string; version: string } | null;
}) {
  const [widget, setWidget] = useState<EmbedWidgetType>(initialWidget);
  const [theme, setTheme] = useState<EmbedTheme>("light");
  const [limit, setLimit] = useState<number>(6);
  const [conf, setConf] = useState<EmbedConference>("ALL");
  const [mode, setMode] = useState<EmbedScoresMode>("all");
  const [gameId, setGameId] = useState<string>(initialGameId || games[0]?.id || "latest");
  const [height, setHeight] = useState<number>(DEFAULT_HEIGHT[initialWidget]);
  const [copied, setCopied] = useState(false);
  const [unbranded, setUnbranded] = useState(true);
  const licenseKey = license && unbranded ? license.key : undefined;

  function selectWidget(next: EmbedWidgetType) {
    setWidget(next);
    setHeight(DEFAULT_HEIGHT[next]);
  }

  const snippet = useMemo(
    () =>
      buildEmbedSnippet({
        widget,
        theme,
        limit,
        conf,
        mode,
        gameId: widget === "game" ? gameId : undefined,
        height,
        licenseKey,
      }),
    [widget, theme, limit, conf, mode, gameId, height, licenseKey],
  );

  // Relative preview URL works seamlessly in localhost, staging and production. With a license, `v` changes with
  // the license so the preview skips the edge cache right after a change (the embed code itself stays the same).
  const licenseVersion = license?.version;
  const previewSrc = useMemo(
    () =>
      buildEmbedUrl({
        widget,
        theme,
        limit,
        conf,
        mode,
        gameId: widget === "game" ? gameId : undefined,
        baseUrl: "",
        licenseKey,
      }) + (licenseKey && licenseVersion ? `&v=${encodeURIComponent(licenseVersion)}` : ""),
    [widget, theme, limit, conf, mode, gameId, licenseKey, licenseVersion],
  );

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(snippet.html);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  const activeMeta = WIDGET_TABS.find((t) => t.id === widget)!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose widget type">
        {WIDGET_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={widget === tab.id}
            onClick={() => selectWidget(tab.id)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
              widget === tab.id
                ? "border-brand-primary bg-brand-primary text-brand-on-primary shadow-sm"
                : "border-brand-border bg-brand-surface text-brand-text hover:border-brand-primary/60"
            }`}
          >
            {tab.live ? (
              <Radio className={`h-3.5 w-3.5 ${widget === tab.id ? "text-white" : "text-brand-danger"}`} aria-hidden="true" />
            ) : null}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        <div className="card space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">Customize widget</p>
            <p className="mt-1 text-sm text-brand-muted">{activeMeta.description}</p>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-brand-muted">Theme</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold ${
                  theme === "light" ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-text"
                }`}
              >
                <Sun className="h-4 w-4" aria-hidden="true" /> Light
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold ${
                  theme === "dark" ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-text"
                }`}
              >
                <Moon className="h-4 w-4" aria-hidden="true" /> Dark
              </button>
            </div>
          </div>

          {widget === "live-scores" ? (
            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-brand-muted">Scoreboard mode</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("all")}
                  className={`min-h-10 rounded-xl border px-2 text-xs font-semibold ${
                    mode === "all" ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-text"
                  }`}
                >
                  Live + Upcoming
                </button>
                <button
                  type="button"
                  onClick={() => setMode("live")}
                  className={`min-h-10 rounded-xl border px-2 text-xs font-semibold ${
                    mode === "live" ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-text"
                  }`}
                >
                  Live Games Focus
                </button>
              </div>
            </div>
          ) : null}

          {widget === "game" ? (
            <label className="block space-y-1.5 text-xs font-semibold uppercase tracking-wide text-brand-muted">
              <span>Select NFL Game</span>
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="block min-h-11 w-full rounded-xl border border-brand-border bg-brand-surface px-3 text-sm font-medium normal-case text-brand-text"
              >
                <option value="latest">Auto-select Live / Next Game</option>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.status === "LIVE" ? "● LIVE — " : ""}{g.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {widget === "standings" || widget === "playoff-odds" ? (
            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-brand-muted">Conference</span>
              <div className="grid grid-cols-3 gap-2">
                {(["ALL", "AFC", "NFC"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setConf(option)}
                    className={`min-h-10 rounded-xl border text-xs font-semibold ${
                      conf === option ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-text"
                    }`}
                  >
                    {option === "ALL" ? "Both" : option}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {widget !== "game" ? (
            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-brand-muted">
                {widget === "live-scores" ? "Games shown" : "Teams shown"}
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {[4, 6, 8, 10, 12].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setLimit(count)}
                    className={`min-h-10 rounded-xl border text-xs font-semibold ${
                      limit === count ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-text"
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <label className="block space-y-1.5 text-xs font-semibold uppercase tracking-wide text-brand-muted">
            <span>Iframe height ({height}px)</span>
            <input
              type="range"
              min={240}
              max={700}
              step={20}
              value={height}
              onChange={(e) => setHeight(Number(e.target.value))}
              className="w-full accent-brand-primary"
            />
          </label>

          {license ? (
            <label className="flex items-start gap-2 rounded-xl border border-brand-border bg-brand-surface2 p-3 text-sm text-brand-text">
              <input type="checkbox" className="mt-1" checked={unbranded} onChange={(e) => setUnbranded(e.target.checked)} />
              <span>
                <span className="font-semibold">No superbowl.gg branding</span>
                <span className="block text-xs text-brand-muted">Your SBGG+ widget license: applies on your licensed domains.</span>
              </span>
            </label>
          ) : null}

          <div className="space-y-2 border-t border-brand-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-text">
                <Code2 className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                Embed HTML code
              </span>
              <button
                type="button"
                onClick={() => void copyCode()}
                className="btn-primary inline-flex min-h-9 items-center gap-1.5 !px-3 !py-1 text-xs"
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{copied ? "Copied!" : "Copy HTML"}</span>
              </button>
            </div>
            <pre className="max-h-40 overflow-auto rounded-xl border border-brand-border bg-brand-surface2 p-3 font-mono text-[11px] leading-5 text-brand-text">
              <code>{snippet.html}</code>
            </pre>
            <p className="text-[11px] leading-4 text-brand-muted">
              Paste into WordPress (Custom HTML block), Ghost, Webflow, Notion or any website. Free for blogs, newsletters and fan sites.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">Live Widget Preview</p>
            <a
              href={previewSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
            >
              <span>Open standalone widget</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
          <div className="rounded-2xl border border-dashed border-brand-border bg-brand-surface2/40 p-3 sm:p-5">
            <iframe
              key={previewSrc}
              src={previewSrc}
              title={activeMeta.label}
              style={{ width: "100%", height: `${height}px`, border: 0 }}
              className="mx-auto block max-w-[680px] rounded-2xl"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
