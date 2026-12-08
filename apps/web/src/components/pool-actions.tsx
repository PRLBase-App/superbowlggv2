"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import Link from "@/components/link";
import { BRACKET_ROUNDS, DEFAULT_BRACKET_SCORING, DEFAULT_SQUARES_PAYOUTS, SQUARES_PERIODS, type BracketRound, type BracketScoring, type SquaresPayouts } from "@sbgg/core";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/messages";
import { trackEvent } from "@/lib/pick-store";

const noSubscribe = () => () => {};

const ROUND_LABEL: Record<BracketRound, MessageKey> = { WC: "ui.bracket.wildCard", DIV: "ui.bracket.divisional", CONF: "ui.bracket.confShort", SB: "ui.bracket.superBowl" };

/** Points-per-round inputs shared by the create form and the organizer tools. */
export function ScoringInputs({ value, onChange, disabled = false }: { value: BracketScoring; onChange: (value: BracketScoring) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return (
    <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4" disabled={disabled}>
      <legend className="mb-1 text-sm text-brand-muted">{t("ui.pools.points")}</legend>
      {BRACKET_ROUNDS.map((round) => (
        <label key={round} className="text-xs text-brand-muted">
          {t(ROUND_LABEL[round])}
          <input
            type="number"
            min={0}
            max={100}
            value={value[round]}
            onChange={(event) => onChange({ ...value, [round]: Math.max(0, Math.min(100, Math.trunc(Number(event.target.value) || 0))) })}
            className="input mt-1 w-full"
          />
        </label>
      ))}
    </fieldset>
  );
}

function PlusNudge({ salesOpen }: { salesOpen: boolean }) {
  const { t } = useI18n();
  return (
    <p className="rounded-xl bg-brand-gold/10 px-4 py-3 text-sm text-brand-text ring-1 ring-brand-gold/50">
      {t("ui.pools.needPlus")}{" "}
      {salesOpen ? <Link href="/plus" className="font-semibold text-brand-gold underline">{t("ui.pools.getPlus")}</Link> : null}
    </p>
  );
}

/** Squares rules shared by the create form and the organizer tools. */
/** Whole-number input that can be cleared while typing; out-of-range values are clamped. */
function NumberField({ value, min, max, onChange, className }: { value: number; min: number; max: number; onChange: (value: number) => void; className: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(event) => {
        const raw = event.target.value;
        setDraft(raw);
        const next = Math.trunc(Number(raw));
        if (raw.trim() !== "" && Number.isFinite(next)) onChange(Math.max(min, Math.min(max, next)));
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  );
}

export function SquaresRulesInputs({ value, onChange, disabled = false }: { value: SquaresRules; onChange: (value: SquaresRules) => void; disabled?: boolean }) {
  const { t } = useI18n();
  const sum = SQUARES_PERIODS.reduce((total, period) => total + value.payouts[period], 0);
  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm text-brand-muted">
          {t("ui.squares.maxPerPlayer")}
          <NumberField min={1} max={100} value={value.maxPerPlayer} onChange={(maxPerPlayer) => onChange({ ...value, maxPerPlayer })} className="input mt-1 block w-24" />
        </label>
        <label className="inline-flex items-center gap-2 pb-2 text-sm text-brand-muted">
          <input type="checkbox" checked={value.reverse} onChange={(event) => onChange({ ...value, reverse: event.target.checked })} />
          {t("ui.squares.reverse")}
        </label>
      </div>
      <div>
        <p className="mb-1 text-sm text-brand-muted">{t("ui.squares.payouts")}</p>
        <div className="grid grid-cols-4 gap-2">
          {SQUARES_PERIODS.map((period) => (
            <label key={period} className="text-xs text-brand-muted">
              {t(`ui.squares.short.${period}`)}
              <NumberField min={0} max={100} value={value.payouts[period]} onChange={(share) => onChange({ ...value, payouts: { ...value.payouts, [period]: share } })} className="input mt-1 w-full" />
            </label>
          ))}
        </div>
        <p className={`mt-1 text-xs ${sum === 100 ? "text-brand-muted" : "text-red-400"}`}>{sum === 100 ? t("ui.squares.payoutsHint") : t("ui.squares.payoutsSum", { sum })}</p>
      </div>
    </fieldset>
  );
}

export interface SquaresRules { maxPerPlayer: number; reverse: boolean; payouts: SquaresPayouts }
export interface SquaresGameOption { id: string; label: string }
type PoolKind = "BRACKET" | "SQUARES";

export function PoolCreateForm({ canCreate, salesOpen, games, initialType = "BRACKET", initialGameId = null }: { canCreate: boolean; salesOpen: boolean; games: SquaresGameOption[]; initialType?: PoolKind; initialGameId?: string | null }) {
  const { t, href } = useI18n();
  const router = useRouter();
  const [type, setType] = useState<PoolKind>(initialType);
  const [name, setName] = useState("");
  const [scoring, setScoring] = useState<BracketScoring>(DEFAULT_BRACKET_SCORING);
  const [gameId, setGameId] = useState<string>(initialGameId && games.some((game) => game.id === initialGameId) ? initialGameId : "");
  const [rules, setRules] = useState<SquaresRules>({ maxPerPlayer: 10, reverse: false, payouts: DEFAULT_SQUARES_PAYOUTS });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"plus" | "error" | null>(null);

  if (!canCreate) return <PlusNudge salesOpen={salesOpen} />;
  const payoutsValid = SQUARES_PERIODS.reduce((total, period) => total + rules.payouts[period], 0) === 100;

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const payload = type === "BRACKET" ? { type, name, scoring } : { type, name, gameId: gameId || null, ...rules };
    try {
      const response = await fetch("/api/pools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = (await response.json().catch(() => ({}))) as { code?: string };
      if (response.ok && body.code) {
        trackEvent("pool_created", { type: type.toLowerCase() });
        router.push(href(`/pools/${body.code}`));
        return;
      }
      setError(response.status === 402 ? "plus" : "error");
    } catch {
      setError("error");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={create} className="space-y-4">
      <fieldset>
        <legend className="mb-1 text-sm text-brand-muted">{t("ui.pools.type")}</legend>
        <div className="inline-flex rounded-xl bg-brand-surface2 p-1 ring-1 ring-brand-border">
          {(["BRACKET", "SQUARES"] as const).map((kind) => (
            <label key={kind} className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold transition ${type === kind ? "bg-brand-gold text-slate-950" : "text-brand-muted hover:text-brand-text"}`}>
              <input type="radio" name="pool-type" value={kind} checked={type === kind} onChange={() => setType(kind)} className="sr-only" />
              {kind === "BRACKET" ? t("ui.pools.typeBracket") : t("ui.pools.typeSquares")}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm text-brand-muted">
        {t("ui.pools.name")}
        <input required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder={type === "SQUARES" ? t("ui.squares.namePlaceholder") : t("ui.pools.namePlaceholder")} className="input mt-1 w-full" />
      </label>
      {type === "BRACKET" ? (
        <ScoringInputs value={scoring} onChange={setScoring} />
      ) : (
        <>
          <label className="block text-sm text-brand-muted">
            {t("ui.squares.game")}
            <select value={gameId} onChange={(event) => setGameId(event.target.value)} className="input mt-1 w-full">
              <option value="">{t("ui.squares.superBowl")}</option>
              {games.map((game) => <option key={game.id} value={game.id}>{game.label}</option>)}
            </select>
          </label>
          <SquaresRulesInputs value={rules} onChange={setRules} />
        </>
      )}
      {error === "plus" ? <PlusNudge salesOpen={salesOpen} /> : error ? <p role="alert" className="text-sm text-red-400">{t("ui.pools.error")}</p> : null}
      <button type="submit" disabled={busy || name.trim().length < 2 || (type === "SQUARES" && !payoutsValid)} className="btn-primary">{busy ? t("ui.pools.creating") : t("ui.pools.create")}</button>
    </form>
  );
}

export function JoinPoolButton({ code }: { code: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/pools/${code}/members`, { method: "POST" });
      if (response.ok) {
        trackEvent("pool_joined", { type: "bracket" });
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { code?: string };
      setError(t(body.code === "FULL" ? "ui.pools.full" : "ui.pools.error"));
    } catch {
      setError(t("ui.pools.error"));
    }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={join} disabled={busy} className="btn-primary">{busy ? t("ui.pools.joining") : t("ui.pools.join")}</button>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
    </div>
  );
}

export function InvitePanel({ url }: { url: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const canShare = useSyncExternalStore(noSubscribe, () => typeof navigator.share === "function", () => false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    try {
      await navigator.share({ title: t("ui.pools.shareText"), text: t("ui.pools.shareText"), url });
      trackEvent("pool_invite_shared", {});
    } catch {
      /* Share sheet closed. */
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input readOnly value={url} aria-label={t("ui.pools.inviteLabel")} onFocus={(event) => event.currentTarget.select()} className="input w-full font-mono text-xs" />
      <div className="flex gap-2">
        <button type="button" onClick={copy} className="btn-secondary whitespace-nowrap">{copied ? t("ui.pools.copied") : t("ui.pools.copy")}</button>
        {canShare ? <button type="button" onClick={share} className="btn-secondary">{t("ui.pools.share")}</button> : null}
      </div>
    </div>
  );
}

export function LeavePoolButton({ code }: { code: string }) {
  const { t, href } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function leave() {
    if (!window.confirm(t("ui.pools.leaveConfirm"))) return;
    setBusy(true);
    const response = await fetch(`/api/pools/${code}/members`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) {
      router.push(href("/pools"));
      return;
    }
    setBusy(false);
  }

  return <button type="button" onClick={leave} disabled={busy} className="text-sm text-brand-muted underline hover:text-red-400">{t("ui.pools.leave")}</button>;
}

export function PrintButton() {
  const { t } = useI18n();
  return <button type="button" onClick={() => window.print()} className="btn-primary">{t("ui.pools.print")}</button>;
}
