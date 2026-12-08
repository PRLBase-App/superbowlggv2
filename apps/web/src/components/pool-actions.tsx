"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import Link from "@/components/link";
import { BRACKET_ROUNDS, DEFAULT_BRACKET_SCORING, type BracketRound, type BracketScoring } from "@sbgg/core";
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

export function PoolCreateForm({ canCreate, salesOpen }: { canCreate: boolean; salesOpen: boolean }) {
  const { t, href } = useI18n();
  const router = useRouter();
  const [name, setName] = useState("");
  const [scoring, setScoring] = useState<BracketScoring>(DEFAULT_BRACKET_SCORING);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"plus" | "error" | null>(null);

  if (!canCreate) return <PlusNudge salesOpen={salesOpen} />;

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/pools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, scoring }) });
      const body = (await response.json().catch(() => ({}))) as { code?: string };
      if (response.ok && body.code) {
        trackEvent("pool_created", { type: "bracket" });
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
      <label className="block text-sm text-brand-muted">
        {t("ui.pools.name")}
        <input required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder={t("ui.pools.namePlaceholder")} className="input mt-1 w-full" />
      </label>
      <ScoringInputs value={scoring} onChange={setScoring} />
      {error === "plus" ? <PlusNudge salesOpen={salesOpen} /> : error ? <p role="alert" className="text-sm text-red-400">{t("ui.pools.error")}</p> : null}
      <button type="submit" disabled={busy || name.trim().length < 2} className="btn-primary">{busy ? t("ui.pools.creating") : t("ui.pools.create")}</button>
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
