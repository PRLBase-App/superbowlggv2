"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BRACKET_SLOTS, bracketMatchups, sanitizePicks, slotRound, type BracketConference, type BracketPicks, type BracketRound, type BracketSlot, type FieldSeed } from "@sbgg/core";
import { useI18n } from "@/i18n/client";
import { trackEvent } from "@/lib/pick-store";

export interface PickerTeam { id: string; abbreviation: string; shortName: string; logoUrl: string | null; primaryColor: string | null }
export interface PickerResults { won: Record<string, BracketRound[]>; eliminated: string[] }

/** edit: own bracket while picks are open (autosaves) · preview: projected field, nothing saved · view: read only. */
type Mode = "edit" | "preview" | "view";
type SaveState = "idle" | "saving" | "saved" | "error";

const CONFERENCE_SLOTS: Record<BracketConference, { WC: BracketSlot[]; DIV: BracketSlot[]; CONF: BracketSlot[] }> = {
  AFC: { WC: ["AFC-WC1", "AFC-WC2", "AFC-WC3"], DIV: ["AFC-DIV1", "AFC-DIV2"], CONF: ["AFC-CONF"] },
  NFC: { WC: ["NFC-WC1", "NFC-WC2", "NFC-WC3"], DIV: ["NFC-DIV1", "NFC-DIV2"], CONF: ["NFC-CONF"] },
};

function parseTiebreaker(value: string): number | null {
  if (!/^\d{1,3}$/.test(value.trim())) return null;
  const total = Number(value);
  return total <= 200 ? total : null;
}

export function BracketPicker({ code, seeds, teams, initialPicks, initialTiebreaker, mode, results }: {
  code: string;
  seeds: FieldSeed[];
  teams: Record<string, PickerTeam>;
  initialPicks: BracketPicks;
  initialTiebreaker: number | null;
  mode: Mode;
  results: PickerResults | null;
}) {
  const { t } = useI18n();
  const [picks, setPicks] = useState<BracketPicks>(() => sanitizePicks(seeds, initialPicks));
  const [tiebreaker, setTiebreaker] = useState(initialTiebreaker === null ? "" : String(initialTiebreaker));
  const [save, setSave] = useState<SaveState>("idle");
  const dirty = useRef(false);
  const tracked = useRef(false);
  const matchups = useMemo(() => bracketMatchups(seeds, picks), [seeds, picks]);
  const seedOf = useMemo(() => new Map(seeds.map((row) => [row.teamId, row.seed])), [seeds]);
  const done = BRACKET_SLOTS.filter((slot) => picks[slot]).length;
  const editable = mode !== "view";
  const complete = done === BRACKET_SLOTS.length && parseTiebreaker(tiebreaker) !== null;

  useEffect(() => {
    if (mode !== "edit" || !dirty.current) return;
    const timer = window.setTimeout(async () => {
      setSave("saving");
      try {
        const response = await fetch(`/api/pools/${code}/picks`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ picks, tiebreaker: parseTiebreaker(tiebreaker) }),
        });
        const body = (await response.json().catch(() => ({}))) as { complete?: boolean };
        setSave(response.ok ? "saved" : "error");
        if (response.ok && body.complete && !tracked.current) {
          tracked.current = true;
          trackEvent("bracket_completed", { pool: code });
        }
      } catch {
        setSave("error");
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [code, mode, picks, tiebreaker]);

  function choose(slot: BracketSlot, teamId: string | null) {
    if (!editable || !teamId) return;
    dirty.current = true;
    setPicks((current) => sanitizePicks(seeds, { ...current, [slot]: current[slot] === teamId ? undefined : teamId }));
  }

  function outcome(slot: BracketSlot, teamId: string): "correct" | "wrong" | null {
    if (!results || picks[slot] !== teamId) return null;
    if (results.won[teamId]?.includes(slotRound(slot))) return "correct";
    return results.eliminated.includes(teamId) ? "wrong" : null;
  }

  const teamButton = (slot: BracketSlot, teamId: string | null, position: number) => {
    const team = teamId ? teams[teamId] : null;
    const picked = Boolean(teamId && picks[slot] === teamId);
    const result = teamId ? outcome(slot, teamId) : null;
    const tone = result === "correct"
      ? "border-emerald-500/70 bg-emerald-500/15"
      : result === "wrong"
        ? "border-red-500/60 bg-red-500/10"
        : picked
          ? "border-brand-gold bg-brand-gold/15 ring-1 ring-brand-gold/60"
          : "border-brand-border bg-brand-surface2";
    return (
      <button
        key={position}
        type="button"
        disabled={!editable || !team}
        aria-pressed={team ? picked : undefined}
        aria-label={team ? `${seedOf.get(team.id)}. ${team.shortName}` : undefined}
        onClick={() => choose(slot, teamId)}
        className={`flex w-full min-w-0 items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-sm transition ${tone} ${editable && team ? "hover:border-brand-gold/70" : "cursor-default"}`}
      >
        {team ? (
          <>
            <span className="w-4 shrink-0 text-right text-xs tabular-nums text-brand-muted">{seedOf.get(team.id)}</span>
            <span className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md" style={team.logoUrl ? undefined : { backgroundColor: team.primaryColor ?? "#1e293b" }}>
              {team.logoUrl ? <Image src={team.logoUrl} alt="" width={36} height={36} className="h-full w-full object-contain" /> : <span className="text-[9px] font-bold text-white">{team.abbreviation}</span>}
            </span>
            <span className={`truncate font-medium ${result === "wrong" ? "text-brand-muted line-through" : "text-brand-text"}`}>{team.shortName}</span>
            {result === "correct" ? <span aria-hidden className="ml-auto text-emerald-400">✓</span> : picked ? <span aria-hidden className="ml-auto text-brand-gold">●</span> : null}
          </>
        ) : (
          <span className="px-6 text-brand-muted">—</span>
        )}
      </button>
    );
  };

  const matchup = (slot: BracketSlot) => {
    const [high, low] = matchups[slot];
    return (
      <div key={slot} role="group" aria-label={`${(high && teams[high]?.shortName) || "—"} – ${(low && teams[low]?.shortName) || "—"}`} className="space-y-1 rounded-xl border border-brand-border/70 bg-brand-surface p-1.5">
        {teamButton(slot, high, 0)}
        {teamButton(slot, low, 1)}
      </div>
    );
  };

  const column = (title: string, slots: BracketSlot[], extra?: ReactNode) => {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{title}</p>
        <div className="flex flex-1 flex-col justify-around gap-3">
          {extra}
          {slots.map(matchup)}
        </div>
      </div>
    );
  };

  const champion = picks.SB ? teams[picks.SB] : null;
  const status = mode === "preview"
    ? t("ui.bracket.waiting")
    : mode === "view"
      ? results ? null : t("ui.bracket.locked")
      : save === "saving" ? t("ui.bracket.saving") : save === "error" ? t("ui.bracket.error") : complete ? t("ui.bracket.complete") : save === "saved" ? t("ui.bracket.saved") : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-brand-text">{t("ui.bracket.progress", { done })}</span>
          <span aria-hidden className="h-2 w-32 overflow-hidden rounded-full bg-brand-surface2 ring-1 ring-brand-border">
            <span className="block h-full bg-brand-gold transition-all" style={{ width: `${(done / BRACKET_SLOTS.length) * 100}%` }} />
          </span>
        </div>
        {status ? <p role="status" aria-live="polite" className={`text-sm ${save === "error" ? "text-red-400" : "text-brand-muted"}`}>{status}</p> : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {(["AFC", "NFC"] as const).map((conference) => {
          const top = seeds.find((row) => row.conference === conference && row.seed === 1);
          const topTeam = top ? teams[top.teamId] : null;
          return (
            <section key={conference} aria-label={conference} className="card space-y-3">
              <h2 className="font-display text-xl font-bold text-brand-text">{conference}</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {column(t("ui.bracket.wildCard"), CONFERENCE_SLOTS[conference].WC, topTeam ? (
                  <p className="rounded-lg border border-dashed border-brand-border px-2 py-1.5 text-xs text-brand-muted">
                    1 · {topTeam.shortName} <span className="uppercase">({t("ui.bracket.bye")})</span>
                  </p>
                ) : null)}
                {column(t("ui.bracket.divisional"), CONFERENCE_SLOTS[conference].DIV)}
                {column(t("ui.bracket.conference", { conference }), CONFERENCE_SLOTS[conference].CONF)}
              </div>
            </section>
          );
        })}
      </div>

      <section aria-label={t("ui.bracket.superBowl")} className="card mx-auto max-w-md space-y-3 border-brand-gold/50">
        <h2 className="text-center font-display text-xl font-bold text-brand-text">{t("ui.bracket.superBowl")}</h2>
        {matchup("SB")}
        {champion ? <p className="text-center text-sm font-semibold text-brand-gold">{t("ui.bracket.champion", { team: champion.shortName })}</p> : null}
        <label className="block text-sm text-brand-muted">
          {t("ui.bracket.tiebreaker")}
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={200}
            value={tiebreaker}
            disabled={!editable}
            onChange={(event) => {
              dirty.current = true;
              setTiebreaker(event.target.value.slice(0, 3));
            }}
            className="input mt-1 block w-28"
          />
        </label>
      </section>
    </div>
  );
}
