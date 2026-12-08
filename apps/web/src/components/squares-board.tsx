"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { SquaresPeriod } from "@sbgg/core";
import { useI18n } from "@/i18n/client";
import { trackEvent } from "@/lib/pick-store";

export interface SquaresAxisView { label: string; logoUrl: string | null; color: string | null }
export interface SquaresCellView { cell: number; name: string; userId: string | null }
export interface SquaresWinnerView { period: SquaresPeriod; cell: number; reverseCell: number | null }

type Mode = { kind: "self" } | { kind: "member"; userId: string } | { kind: "guest" } | { kind: "erase" };

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  return words.length === 1 ? words[0]!.slice(0, 3) : `${words[0]![0]}${words.at(-1)![0]}`.toUpperCase();
}

function AxisLabel({ axis, vertical = false }: { axis: SquaresAxisView; vertical?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-text ${vertical ? "[writing-mode:vertical-rl] rotate-180" : ""}`}>
      {axis.logoUrl ? <Image src={axis.logoUrl} alt="" width={30} height={30} className={`h-5 w-5 object-contain ${vertical ? "rotate-90" : ""}`} /> : null}
      {axis.label}
    </span>
  );
}

/** 10×10 squares board: claim/release squares, organizer assignment, digits, winners and the live square. */
export function SquaresBoard(props: {
  code: string;
  column: SquaresAxisView;
  row: SquaresAxisView;
  columnDigits: number[];
  rowDigits: number[];
  cells: SquaresCellView[];
  locked: boolean;
  member: boolean;
  organizer: boolean;
  meId: string | null;
  maxPerPlayer: number;
  members: Array<{ userId: string; name: string }>;
  winners: SquaresWinnerView[];
  live: number | null;
  refresh: boolean;
  readOnly?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [cells, setCells] = useState(() => new Map(props.cells.map((row) => [row.cell, row])));
  const [mode, setMode] = useState<Mode>({ kind: "self" });
  const [guest, setGuest] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const drawn = props.columnDigits.length === 10 && props.rowDigits.length === 10;
  const interactive = !props.readOnly && props.member && !props.locked;
  const myCount = [...cells.values()].filter((row) => row.userId && row.userId === props.meId).length;

  // Server data wins after every refresh (other people's claims, organizer changes).
  const [serverCells, setServerCells] = useState(props.cells);
  if (serverCells !== props.cells) {
    setServerCells(props.cells);
    setCells(new Map(props.cells.map((row) => [row.cell, row])));
  }

  useEffect(() => {
    if (!props.refresh || props.readOnly) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [props.refresh, props.readOnly, router]);

  const tags = useMemo(() => {
    const out = new Map<number, string[]>();
    for (const winner of props.winners) {
      const label = t(`ui.squares.short.${winner.period}`);
      out.set(winner.cell, [...(out.get(winner.cell) ?? []), label]);
      if (winner.reverseCell !== null) out.set(winner.reverseCell, [...(out.get(winner.reverseCell) ?? []), `${label}↺`]);
    }
    return out;
  }, [props.winners, t]);

  async function tap(cell: number) {
    if (!interactive || busy !== null) return;
    const current = cells.get(cell);
    let body: Record<string, unknown> = { cell };
    if (props.organizer && mode.kind !== "self") {
      if (mode.kind === "erase") body = { cell, assign: null };
      else if (mode.kind === "member") body = { cell, assign: { userId: mode.userId } };
      else {
        if (!guest.trim()) return;
        body = { cell, assign: { guestName: guest.trim() } };
      }
    } else if (current && current.userId !== props.meId) {
      setMessage(t("ui.squares.taken"));
      return;
    }
    setBusy(cell);
    setMessage(null);
    try {
      const response = await fetch(`/api/pools/${props.code}/squares`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = (await response.json().catch(() => ({}))) as { code?: string; owner?: { userId?: string | null; guestName?: string | null } | null };
      if (response.ok) {
        setCells((map) => {
          const next = new Map(map);
          if (!result.owner) next.delete(cell);
          else {
            const userId = result.owner.userId ?? null;
            const name = userId ? props.members.find((member) => member.userId === userId)?.name ?? (userId === props.meId ? t("ui.squares.forMe") : "") : result.owner.guestName ?? "";
            next.set(cell, { cell, userId, name });
          }
          return next;
        });
        if (result.owner && !current) trackEvent("squares_claimed", { pool: props.code });
        router.refresh();
      } else {
        setMessage(result.code === "TAKEN" ? t("ui.squares.taken") : result.code === "MAX_SQUARES" ? t("ui.squares.max", { max: props.maxPerPlayer }) : result.code === "LOCKED" ? t("ui.squares.locked") : result.code === "FULL" ? t("ui.pools.full") : t("ui.pools.error"));
        if (result.code === "TAKEN" || result.code === "LOCKED") router.refresh();
      }
    } catch {
      setMessage(t("ui.pools.error"));
    }
    setBusy(null);
  }

  return (
    <div className="space-y-3">
      {interactive ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-brand-muted">
          <span>{t("ui.squares.claimHint", { max: props.maxPerPlayer })}</span>
          <span className="font-semibold text-brand-text">{t("ui.squares.mine", { count: myCount, max: props.maxPerPlayer })}</span>
        </div>
      ) : null}
      {interactive && props.organizer ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-surface2 px-3 py-2 text-sm ring-1 ring-brand-border">
          <label className="flex items-center gap-2 text-brand-muted">
            {t("ui.squares.fillFor")}
            <select
              value={mode.kind === "member" ? `member:${mode.userId}` : mode.kind}
              onChange={(event) => {
                const value = event.target.value;
                setMode(value.startsWith("member:") ? { kind: "member", userId: value.slice(7) } : ({ kind: value } as Mode));
              }}
              className="input py-1 text-sm"
            >
              <option value="self">{t("ui.squares.forMe")}</option>
              {props.members.filter((member) => member.userId !== props.meId).map((member) => <option key={member.userId} value={`member:${member.userId}`}>{member.name}</option>)}
              <option value="guest">{t("ui.squares.forGuest")}</option>
              <option value="erase">{t("ui.squares.erase")}</option>
            </select>
          </label>
          {mode.kind === "guest" ? <input value={guest} onChange={(event) => setGuest(event.target.value)} maxLength={40} placeholder={t("ui.squares.guestName")} aria-label={t("ui.squares.guestName")} className="input w-40 py-1 text-sm" /> : null}
        </div>
      ) : null}
      {message ? <p role="alert" className="text-sm text-red-400">{message}</p> : null}

      <div className="overflow-x-auto">
        <div className="mx-auto min-w-[300px] max-w-2xl">
          <div className="mb-1 pl-11 text-center"><AxisLabel axis={props.column} /></div>
          <div className="flex">
            <div className="flex w-5 items-center justify-center"><AxisLabel axis={props.row} vertical /></div>
            <div className="grid flex-1 gap-px rounded-lg bg-brand-border/60 p-px" style={{ gridTemplateColumns: "1.5rem repeat(10, minmax(0, 1fr))" }}>
              <div className="bg-brand-surface" />
              {Array.from({ length: 10 }, (_, column) => (
                <div key={`c${column}`} className="flex h-6 items-center justify-center bg-brand-surface2 font-display text-sm font-bold text-brand-gold">{drawn ? props.columnDigits[column] : "?"}</div>
              ))}
              {Array.from({ length: 10 }, (_, row) => (
                <div key={`r${row}`} className="contents">
                  <div className="flex items-center justify-center bg-brand-surface2 font-display text-sm font-bold text-brand-gold">{drawn ? props.rowDigits[row] : "?"}</div>
                  {Array.from({ length: 10 }, (_, column) => {
                    const cell = row * 10 + column;
                    const owner = cells.get(cell);
                    const mine = Boolean(owner?.userId && owner.userId === props.meId);
                    const cellTags = tags.get(cell);
                    const isLive = props.live === cell;
                    const tone = cellTags
                      ? "bg-emerald-500/25 text-brand-text"
                      : mine
                        ? "bg-brand-gold/25 text-brand-text"
                        : owner
                          ? "bg-brand-surface text-brand-text"
                          : "bg-brand-surface/60 text-brand-muted";
                    return (
                      <button
                        key={cell}
                        type="button"
                        disabled={!interactive || busy === cell}
                        onClick={() => tap(cell)}
                        title={owner?.name || undefined}
                        aria-label={t("ui.squares.cell", { column: drawn ? props.columnDigits[column]! : column + 1, row: drawn ? props.rowDigits[row]! : row + 1, owner: owner?.name || t("ui.squares.free") })}
                        className={`relative flex aspect-square min-w-0 flex-col items-center justify-center overflow-hidden px-0.5 text-[9px] leading-tight sm:text-[11px] ${tone} ${interactive ? "hover:ring-2 hover:ring-brand-gold/70" : "cursor-default"} ${isLive ? "z-10 animate-pulse ring-2 ring-amber-400" : ""}`}
                      >
                        {owner ? (
                          <>
                            <span className="hidden w-full truncate text-center font-medium sm:block">{owner.name}</span>
                            <span className="font-semibold sm:hidden">{initials(owner.name)}</span>
                          </>
                        ) : interactive ? <span aria-hidden className="text-brand-border">+</span> : null}
                        {cellTags ? <span className="mt-0.5 rounded bg-emerald-600 px-0.5 text-[8px] font-bold text-white sm:text-[9px]">{cellTags.join(" ")}</span> : null}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
