"use client";

import Link from "@/components/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, RefreshCw, Star } from "lucide-react";
import type { PredictionMarketGroupKey, PredictionOptionMarket, PredictionOptionsResult } from "@/lib/prediction-options";
import { pickReturnTo } from "@/lib/return-url";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/messages/en";

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

interface GameOption {
  id: string;
  homeAbbr: string;
  awayAbbr: string;
}

type ComposerMarket = PredictionMarketGroupKey | "COMMUNITY";

function americanOdds(price: number): string {
  return price >= 2 ? `+${Math.round((price - 1) * 100)}` : `${Math.round(-100 / (price - 1))}`;
}

function errorMessage(code: string | undefined, fallback: string, t: Translate): string {
  if (code === "AUTH_REQUIRED") return t("ui.pb.errAuth");
  if (code === "GAME_STARTED") return t("ui.pb.errStarted");
  if (code === "ODDS_STALE") return t("ui.pb.errStale");
  if (code === "OUTCOME_NOT_FOUND" || code === "MARKET_UNAVAILABLE") return t("ui.pb.errOutcome");
  if (code === "PLAYER_UNVERIFIED") return t("ui.pb.errPlayer");
  return fallback;
}

function marketFamily(market: PredictionOptionMarket): string {
  return `${market.key}:${market.name}`;
}

function newRequestId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  }
}

function parseUnitsInput(raw: string, error: string): { value: number | null; valid: boolean; error: string | null } {
  const trimmed = raw.trim();
  if (/[eExX]/.test(trimmed)) return { value: null, valid: false, error };
  const normalized = trimmed.replaceAll(",", ".");
  if (!normalized) return { value: null, valid: false, error };
  const v = Number(normalized);
  if (!Number.isFinite(v)) return { value: null, valid: false, error };
  if (v < 0.5 || v > 10) return { value: v, valid: false, error };
  const doubled = v * 2;
  if (Math.abs(doubled - Math.round(doubled)) > 1e-9) return { value: v, valid: false, error };
  return { value: v, valid: true, error: null };
}

function BookmakerCarousel({ markets, selectedId, onSelect }: {
  markets: PredictionOptionMarket[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const { t } = useI18n();
  const rail = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ left: false, right: markets.length > 1 });

  function measure() {
    const node = rail.current;
    if (!node) return;
    setBounds({ left: node.scrollLeft > 1, right: node.scrollLeft + node.clientWidth < node.scrollWidth - 1 });
  }

  useEffect(() => {
    measure();
    const node = rail.current;
    if (!node) return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [markets]);

  function move(direction: -1 | 1) {
    rail.current?.scrollBy({ left: direction * Math.max(180, (rail.current?.clientWidth ?? 300) * 0.75), behavior: "smooth" });
  }

  return (
    <div className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-1">
      <button type="button" className="btn-ghost h-11 !p-0" disabled={!bounds.left} onClick={() => move(-1)} aria-label={t("ui.pb.prevBooks")}><ChevronLeft className="h-5 w-5" /></button>
      <div
        ref={rail}
        className="scrollbar-subtle flex min-w-0 snap-x gap-2 overflow-x-auto overscroll-x-contain pb-1"
        onScroll={measure}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
          if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
        }}
        role="list"
        aria-label={t("ui.pb.bookmaker")}
        tabIndex={0}
      >
        {markets.map((market) => (
          <button
            key={market.id}
            type="button"
            onClick={() => onSelect(market.id)}
            aria-pressed={market.id === selectedId}
            className={`tab min-h-11 shrink-0 snap-start whitespace-nowrap border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${market.id === selectedId ? "tab-active border-brand-primary/30" : "border-brand-border bg-brand-surface"}`}
          >
            {market.bookmaker}
          </button>
        ))}
      </div>
      <button type="button" className="btn-ghost h-11 !p-0" disabled={!bounds.right} onClick={() => move(1)} aria-label={t("ui.pb.nextBooks")}><ChevronRight className="h-5 w-5" /></button>
    </div>
  );
}

export function PredictionComposer({ game, options, authenticated, initialOutcomeId, initialMarketGroup }: {
  game: GameOption;
  options: PredictionOptionsResult;
  authenticated: boolean;
  initialOutcomeId?: string;
  initialMarketGroup?: ComposerMarket;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const unitsError = t("ui.pb.errUnits");
  const restoredMarket = options.markets.find((candidate) => candidate.outcomes.some((outcome) => outcome.id === initialOutcomeId));
  const requestedGroup = initialMarketGroup === "COMMUNITY"
    ? (options.community.available ? initialMarketGroup : undefined)
    : options.groups.some(({ key }) => key === initialMarketGroup) ? initialMarketGroup : undefined;
  const firstGroup = restoredMarket?.group ?? requestedGroup ?? options.groups[0]?.key ?? (options.community.available ? "COMMUNITY" : "MONEYLINE");
  const [availableOptions, setAvailableOptions] = useState(options);
  const [marketGroup, setMarketGroup] = useState<ComposerMarket>(firstGroup);
  const [family, setFamily] = useState(restoredMarket ? marketFamily(restoredMarket) : "");
  const [bookmakerMarketId, setBookmakerMarketId] = useState(restoredMarket?.id ?? "");
  const [outcomeId, setOutcomeId] = useState(initialOutcomeId && restoredMarket ? initialOutcomeId : "");
  const [playerId, setPlayerId] = useState("");
  const [statKey, setStatKey] = useState(availableOptions.community.stats[0]?.key ?? "");
  const [selection, setSelection] = useState<"over" | "under">("over");
  const [line, setLine] = useState(0.5);
  const [confidence, setConfidence] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [analysis, setAnalysis] = useState("");
  const [units, setUnits] = useState(1);
  const [unitsInput, setUnitsInput] = useState("1");
  const [error, setError] = useState<string | null>(initialOutcomeId && !restoredMarket ? t("ui.pb.errSavedGone") : null);
  const [errorCode, setErrorCode] = useState<string | null>(initialOutcomeId && !restoredMarket ? "OUTCOME_NOT_FOUND" : null);
  const [publishing, setPublishing] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const requestId = useRef<string | null>(null);

  const group = availableOptions.groups.find(({ key }) => key === marketGroup);
  const families = useMemo(() => Array.from(new Map((group?.markets ?? []).map((market) => [marketFamily(market), { id: marketFamily(market), label: market.name }])).values()), [group]);
  const activeFamily = family || families[0]?.id || "";
  const bookmakerMarkets = (group?.markets ?? []).filter((market) => marketFamily(market) === activeFamily);
  const activeMarket = bookmakerMarkets.find(({ id }) => id === bookmakerMarketId) ?? bookmakerMarkets[0];
  const outcome = activeMarket?.outcomes.find((candidate) => candidate.id === outcomeId);
  const activeStat = availableOptions.community.stats.find(({ key }) => key === statKey);
  const communityComplete = marketGroup === "COMMUNITY" && Boolean(playerId && activeStat && line >= 0.5 && line <= activeStat.max && line % 1 === 0.5);
  const returnTo = outcome ? pickReturnTo(game.id, outcome.id) : `/predict?game=${encodeURIComponent(game.id)}`;
  const parsedUnits = useMemo(() => parseUnitsInput(unitsInput, unitsError), [unitsInput, unitsError]);
  const unitsValid = parsedUnits.valid && parsedUnits.value !== null;
  const effectiveUnits = unitsValid ? (parsedUnits.value as number) : units;

  function chooseGroup(next: ComposerMarket) {
    setMarketGroup(next);
    setFamily("");
    setBookmakerMarketId("");
    setOutcomeId("");
    setError(null);
    setErrorCode(null);
    requestId.current = null;
  }

  function applyUnits(value: number) {
    setUnits(value);
    setUnitsInput(String(value));
  }

  async function refreshOptions(): Promise<PredictionOptionsResult | null> {
    setError(null);
    setErrorCode(null);
    try {
      const response = await fetch(`/api/games/${encodeURIComponent(game.id)}/prediction-options`, { cache: "no-store" });
      const body = await response.json().catch(() => null) as PredictionOptionsResult | { error?: string; code?: string } | null;
      if (!response.ok || !body || !("markets" in body)) {
        setError(body && "error" in body ? body.error ?? t("ui.pb.errLoad") : t("ui.pb.errLoad"));
        setErrorCode(body && "code" in body && typeof body.code === "string" ? body.code : "NETWORK_ERROR");
        return null;
      }
      setAvailableOptions(body);
      const selectedStillExists = body.markets.some((market) => market.outcomes.some((item) => item.id === outcomeId));
      if (outcomeId && !selectedStillExists) {
        setOutcomeId("");
        setError(body.availability === "AVAILABLE" ? t("ui.pb.errMoved") : body.reason);
        setErrorCode(body.availability === "STALE" ? "ODDS_STALE" : "OUTCOME_NOT_FOUND");
      }
      if (playerId && !body.community.players.some((player) => player.id === playerId)) setPlayerId("");
      return body;
    } catch {
      setError(t("ui.pb.errNetwork"));
      setErrorCode("NETWORK_ERROR");
      return null;
    }
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (marketGroup !== "COMMUNITY" && !outcome) { setError(t("ui.pb.errChoose")); return; }
    if (marketGroup === "COMMUNITY" && !communityComplete) { setError(t("ui.pb.errCommunity")); return; }
    if (!unitsValid || parsedUnits.value === null) { setError(unitsError); return; }
    if (!authenticated) { router.push(`/auth/sign-up?next=${encodeURIComponent(returnTo)}`); return; }

    setPublishing(true);
    setError(null);
    setErrorCode(null);
    try {
      const current = await refreshOptions();
      if (!current) { setPublishing(false); return; }
      if (marketGroup !== "COMMUNITY" && outcome && !current.markets.some((market) => market.outcomes.some((item) => item.id === outcome.id))) { setError(t("ui.pb.errOutcome")); setErrorCode("OUTCOME_NOT_FOUND"); setPublishing(false); return; }
      if (marketGroup === "COMMUNITY" && !current.community.players.some((player) => player.id === playerId)) { setError(t("ui.pb.errGone")); setErrorCode("PLAYER_UNVERIFIED"); setPublishing(false); return; }
      requestId.current ??= newRequestId();
      const payload = marketGroup === "COMMUNITY"
        ? { source: "COMMUNITY", clientRequestId: requestId.current, gameId: game.id, playerId, statKey, selection, line, confidence, analysis: analysis || null, virtualUnits: parsedUnits.value }
        : { source: "PROVIDER", clientRequestId: requestId.current, gameId: game.id, marketOutcomeId: outcome?.id, confidence, analysis: analysis || null, virtualUnits: parsedUnits.value };
      const response = await fetch("/api/predictions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json().catch(() => ({})) as { error?: string; code?: string; id?: string };
      if (!response.ok || !body.id) {
        setErrorCode(body.code ?? "PUBLISH_FAILED");
        setError(errorMessage(body.code, body.error ?? t("ui.pb.errPublish"), t));
        setPublishing(false);
        return;
      }
      setPublishedId(body.id);
      setPublishing(false);
      router.refresh();
    } catch {
      setErrorCode("NETWORK_ERROR");
      setError(t("ui.pb.errNetwork"));
      setPublishing(false);
    }
  }

  if (!availableOptions.groups.length && !availableOptions.community.available) {
    return <div className="card text-center"><AlertCircle className="mx-auto h-6 w-6 text-brand-warning" /><p className="mt-3 font-semibold text-brand-text">{t("ui.pb.noneTitle")}</p><p className="mt-1 text-sm text-brand-muted">{t("ui.pb.noneBody")}</p><button type="button" className="btn-secondary mt-4 min-h-11" onClick={() => void refreshOptions()}><RefreshCw className="h-4 w-4" /> {t("ui.pb.refresh")}</button></div>;
  }

  const canSubmit = Boolean(outcome || communityComplete) && unitsValid && !publishing;
  const summaryUnits = effectiveUnits;

  return (
    <form onSubmit={publish} className="card min-w-0 space-y-5" aria-label={t("ui.pb.formAria", { away: game.awayAbbr, home: game.homeAbbr })}>
      <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-primary">{t("ui.pb.kicker")}</p><h2 className="mt-1 font-display text-xl font-semibold text-brand-text">{game.awayAbbr} @ {game.homeAbbr}</h2></div></div>

      <fieldset><legend className="label">{t("ui.pb.market")}</legend><div className="scrollbar-subtle flex max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-1">{availableOptions.groups.map((item) => <button key={item.key} type="button" aria-pressed={marketGroup === item.key} onClick={() => chooseGroup(item.key)} className={`tab min-h-11 shrink-0 border whitespace-nowrap ${marketGroup === item.key ? "tab-active border-brand-primary/30" : "border-brand-border bg-brand-surface"}`}>{item.label}</button>)}{availableOptions.community.available ? <button type="button" aria-pressed={marketGroup === "COMMUNITY"} onClick={() => chooseGroup("COMMUNITY")} className={`tab min-h-11 shrink-0 border whitespace-nowrap ${marketGroup === "COMMUNITY" ? "tab-active border-brand-primary/30" : "border-brand-border bg-brand-surface"}`}>{t("ui.pb.community")}</button> : null}</div></fieldset>

      {marketGroup === "COMMUNITY" ? (
        <div className="space-y-4 rounded-xl border border-brand-secondary/30 bg-brand-secondary/5 p-3">
          <div><p className="text-sm font-semibold text-brand-text">{t("ui.pb.createLine")}</p><p className="mt-1 text-xs text-brand-muted">{t("ui.pb.createHint")}</p></div>
          <div><label className="label" htmlFor={`player-${game.id}`}>{t("ui.pb.player")}</label><select id={`player-${game.id}`} className="input" value={playerId} onChange={(event) => { setPlayerId(event.target.value); requestId.current = null; }} required><option value="">{t("ui.pb.choosePlayer")}</option>{availableOptions.community.players.map((player) => <option key={player.id} value={player.id}>{player.teamAbbreviation} · {player.name}{player.position ? ` (${player.position})` : ""}</option>)}</select></div>
          <div><label className="label" htmlFor={`stat-${game.id}`}>{t("ui.pb.stat")}</label><select id={`stat-${game.id}`} className="input" value={statKey} onChange={(event) => { setStatKey(event.target.value); setLine(0.5); requestId.current = null; }}>{availableOptions.community.stats.map((stat) => <option key={stat.key} value={stat.key}>{stat.label}</option>)}</select></div>
          <div className="grid grid-cols-2 gap-3"><fieldset><legend className="label">{t("ui.pb.side")}</legend><div className="grid grid-cols-2 gap-1">{(["over", "under"] as const).map((value) => <button key={value} type="button" aria-pressed={selection === value} onClick={() => { setSelection(value); requestId.current = null; }} className={`min-h-11 rounded-lg border text-sm font-bold ${selection === value ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-muted"}`}>{value === "over" ? t("ui.pb.over") : t("ui.pb.under")}</button>)}</div></fieldset><div><label className="label" htmlFor={`line-${game.id}`}>{t("ui.pb.line")}</label><input id={`line-${game.id}`} className="input" type="number" min={0.5} max={activeStat?.max ?? 0.5} step={0.5} value={line} onChange={(event) => { setLine(Number(event.target.value)); requestId.current = null; }} /><p className="mt-1 text-[11px] text-brand-muted">{t("ui.pb.max", { n: activeStat?.max ?? 0.5 })}</p></div></div>
        </div>
      ) : (
        <>
          {families.length > 1 ? <fieldset><legend className="label">{t("ui.pb.line")}</legend><div className="scrollbar-subtle flex max-w-full gap-2 overflow-x-auto pb-1">{families.map((item) => <button key={item.id} type="button" onClick={() => { setFamily(item.id); setBookmakerMarketId(""); setOutcomeId(""); }} className={`tab min-h-11 shrink-0 border whitespace-nowrap ${activeFamily === item.id ? "tab-active border-brand-primary/30" : "border-brand-border bg-brand-surface"}`}>{item.label}</button>)}</div></fieldset> : null}
          <fieldset><legend className="label">{t("ui.pb.bookmaker")}</legend><BookmakerCarousel markets={bookmakerMarkets} selectedId={activeMarket?.id ?? ""} onSelect={(id) => { setBookmakerMarketId(id); setOutcomeId(""); requestId.current = null; }} /></fieldset>
          <fieldset><legend className="label">{t("ui.pb.outcome", { name: activeMarket?.name ?? "" })}</legend><div className="grid gap-2 sm:grid-cols-2">{activeMarket?.outcomes.map((item) => <button key={item.id} type="button" aria-pressed={item.id === outcomeId} onClick={() => { setOutcomeId(item.id); setError(null); setErrorCode(null); requestId.current = null; }} className={`min-h-14 rounded-xl border p-3 text-left transition ${item.id === outcomeId ? "border-brand-primary bg-brand-primary/10 ring-2 ring-brand-primary/20" : "border-brand-border bg-brand-surface2 hover:border-brand-primary/50"}`}><span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-brand-text">{item.name}{item.description ? ` · ${item.description}` : ""}</span><span className="scoreboard-num text-brand-primary">{americanOdds(item.price)}</span></span><span className="mt-1 flex items-center justify-between gap-2 text-xs text-brand-muted"><span>{item.point != null ? t("ui.pb.lineValue", { value: `${item.point > 0 ? "+" : ""}${item.point}` }) : activeMarket.bookmaker}</span>{item.isBestOdds ? <span className="inline-flex items-center gap-1 font-semibold text-brand-success"><Star className="h-3 w-3" /> {t("ui.pb.best")}</span> : null}</span></button>)}</div></fieldset>
        </>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset><legend className="label">{t("ui.pb.confidence")}</legend><div className="grid grid-cols-3 gap-1 rounded-xl bg-brand-surface2 p-1">{(["LOW", "MEDIUM", "HIGH"] as const).map((value) => <button key={value} type="button" aria-pressed={confidence === value} onClick={() => { setConfidence(value); requestId.current = null; }} className={`min-h-11 rounded-lg px-2 text-xs font-bold ${confidence === value ? "bg-brand-surface text-brand-primary shadow-sm" : "text-brand-muted hover:text-brand-text"}`}>{value === "MEDIUM" ? t("ui.pb.medium") : value === "LOW" ? t("ui.pb.low") : t("ui.pb.high")}</button>)}</div></fieldset>
        <fieldset>
          <legend className="label"><label htmlFor={`units-${game.id}`}>{t("ui.pb.units")}</label></legend>
          <input
            id={`units-${game.id}`}
            className="input"
            type="number"
            inputMode="decimal"
            min={0.5}
            max={10}
            step={0.5}
            value={unitsInput}
            onChange={(event) => { setUnitsInput(event.target.value); const parsed = parseUnitsInput(event.target.value, unitsError); if (parsed.valid && parsed.value !== null) setUnits(parsed.value); requestId.current = null; }}
            aria-invalid={!unitsValid}
            aria-describedby={`units-help-${game.id}${parsedUnits.error ? ` units-error-${game.id}` : ""}`}
          />
          <div className="mt-2 grid grid-cols-4 gap-1">
            {[{ label: "1", value: 1 }, { label: "2", value: 2 }, { label: "5", value: 5 }, { label: "Max", value: 10 }].map((chip) => (
              <button
                key={chip.label}
                type="button"
                aria-pressed={effectiveUnits === chip.value}
                onClick={() => { applyUnits(chip.value); requestId.current = null; }}
                className={`min-h-11 rounded-lg border text-sm font-bold ${effectiveUnits === chip.value ? "border-brand-primary bg-brand-primary/10 text-brand-primary" : "border-brand-border text-brand-muted"}`}
              >
                {chip.label === "Max" ? "Max=10" : chip.label}
              </button>
            ))}
          </div>
          <p id={`units-help-${game.id}`} className="mt-1 text-[11px] text-brand-muted">{t("ui.pb.unitsHelp")}</p>
          {parsedUnits.error ? <p id={`units-error-${game.id}`} role="alert" className="mt-1 text-xs font-semibold text-brand-danger">{parsedUnits.error}</p> : null}
        </fieldset>
      </div>
      <div><label className="label" htmlFor={`analysis-${game.id}`}>{t("ui.pb.analysis")}</label><textarea id={`analysis-${game.id}`} className="input min-h-20" placeholder={t("ui.pb.analysisPlaceholder")} value={analysis} onChange={(event) => { setAnalysis(event.target.value); requestId.current = null; }} maxLength={2_000} /></div>
      {error ? <div className="rounded-xl border border-brand-danger/30 bg-brand-danger/10 p-3 text-sm text-brand-danger" role="alert"><p>{error}</p>{["ODDS_STALE", "NETWORK_ERROR", "OUTCOME_NOT_FOUND"].includes(errorCode ?? "") ? <button type="button" className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold underline" onClick={() => void refreshOptions()}><RefreshCw className="h-4 w-4" /> {t("ui.pb.refreshCurrent")}</button> : null}</div> : null}
      {publishedId ? (
        <div className="rounded-xl border border-brand-success/30 bg-brand-success/10 p-3 text-sm" role="status">
          <p className="flex items-center gap-2 font-semibold text-brand-text"><CheckCircle2 className="h-4 w-4 text-brand-success" /> {t("ui.pb.published")}</p>
          <p className="mt-1 text-xs text-brand-muted"><Link href={`/predictions/${publishedId}`} className="font-bold text-brand-primary hover:underline">{t("ui.pb.viewYour", { id: publishedId })}</Link></p>
          <div className="mt-3 flex gap-2">
            <Link href={`/predictions/${publishedId}`} className="btn-secondary min-h-11 flex-1 text-center">{t("ui.pb.viewPick")}</Link>
          </div>
        </div>
      ) : null}
      <div className="sticky bottom-0 -mx-5 border-t border-brand-border bg-brand-bg/95 px-5 py-3 backdrop-blur">
        {(outcome || communityComplete) ? <div className="mb-2 rounded-xl border border-brand-border bg-brand-surface2 p-3 text-sm" aria-live="polite"><span className="flex items-center gap-2 font-semibold text-brand-text"><CheckCircle2 className="h-4 w-4 text-brand-success" />{marketGroup === "COMMUNITY" ? `${activeStat?.label}: ${selection} ${line}` : `${activeMarket?.name}: ${outcome?.name}`}</span><span className="mt-1 block text-xs text-brand-muted">{summaryUnits === 1 ? t("ui.pb.summaryUnitOne") : t("ui.pb.summaryUnits", { n: summaryUnits })} · {marketGroup === "COMMUNITY" ? t("ui.pb.summaryCommunity") : activeMarket?.bookmaker} · {t("ui.pb.noValue")}</span></div> : null}
        <button type="submit" disabled={!canSubmit} className="btn-primary min-h-12 w-full">{publishing ? t("ui.pb.checking") : authenticated ? t("ui.pb.publish") : t("ui.pb.join")}</button>
      </div>
      {!authenticated && (outcome || communityComplete) ? <p className="text-center text-xs text-brand-muted">{t("ui.pb.haveAccount")} <Link href={`/auth/sign-in?next=${encodeURIComponent(returnTo)}`} className="font-bold text-brand-primary hover:underline">{t("ui.pb.signIn")}</Link>.</p> : null}
    </form>
  );
}

export const PredictionBuilder = PredictionComposer;
