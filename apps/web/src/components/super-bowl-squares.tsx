"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Check, Copy, Printer, RotateCcw, Shuffle } from "lucide-react";
import {
  calculateSquaresPayouts,
  decodeSquaresState,
  encodeSquaresState,
  shuffleDigits,
} from "@/lib/super-bowl-tools";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/messages/en";

const STORAGE_KEY = "sbgg.superbowl-lxi-squares.v1";

export function SuperBowlSquaresBoard() {
  const { t, tag } = useI18n();
  const headingId = useId();
  const topTeamId = useId();
  const leftTeamId = useId();
  const playerId = useId();
  const priceId = useId();

  const [topTeam, setTopTeam] = useState(() => t("ui.sqTool.afc"));
  const [leftTeam, setLeftTeam] = useState(() => t("ui.sqTool.nfc"));
  const [activePlayer, setActivePlayer] = useState("");
  const [pricePerSquare, setPricePerSquare] = useState("10");
  const [topDigits, setTopDigits] = useState<Array<number | null>>(() => Array(10).fill(null));
  const [leftDigits, setLeftDigits] = useState<Array<number | null>>(() => Array(10).fill(null));
  const [cells, setCells] = useState<string[]>(() => Array(100).fill(""));
  const [statusMessage, setStatusMessage] = useState<MessageKey | "">("");
  const [copied, setCopied] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const hash = window.location.hash;
        const match = hash.match(/board=([A-Za-z0-9_-]+)/);
        const fromHash = match?.[1] ? decodeSquaresState(match[1]) : null;
        if (fromHash) {
          setTopTeam(fromHash.topTeam);
          setLeftTeam(fromHash.leftTeam);
          setTopDigits(fromHash.topDigits);
          setLeftDigits(fromHash.leftDigits);
          setCells(fromHash.cells);
          setPricePerSquare(String(fromHash.price));
          setStatusMessage("ui.sqTool.loaded");
          setHydrated(true);
          return;
        }
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = decodeSquaresState(saved);
          if (parsed) {
            setTopTeam(parsed.topTeam);
            setLeftTeam(parsed.leftTeam);
            setTopDigits(parsed.topDigits);
            setLeftDigits(parsed.leftDigits);
            setCells(parsed.cells);
            setPricePerSquare(String(parsed.price));
          }
        }
      } catch {
        /* ignore storage/hash errors */
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const numericPrice = useMemo(() => {
    const parsed = Number.parseFloat(pricePerSquare);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [pricePerSquare]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const encoded = encodeSquaresState({
        topTeam,
        leftTeam,
        topDigits,
        leftDigits,
        cells,
        price: numericPrice,
      });
      window.localStorage.setItem(STORAGE_KEY, encoded);
    } catch {
      /* ignore storage errors */
    }
  }, [hydrated, topTeam, leftTeam, topDigits, leftDigits, cells, numericPrice]);

  const claimedCount = useMemo(() => cells.filter((c) => c.trim().length > 0).length, [cells]);
  const payouts = useMemo(() => calculateSquaresPayouts(numericPrice, claimedCount), [numericPrice, claimedCount]);

  function handleCellClick(index: number) {
    const name = activePlayer.trim().slice(0, 20);
    setCells((prev) => {
      const next = [...prev];
      if (!name) {
        next[index] = "";
      } else if (next[index] === name) {
        next[index] = "";
      } else {
        next[index] = name;
      }
      return next;
    });
  }

  function handleRandomizeDigits() {
    setTopDigits(shuffleDigits());
    setLeftDigits(shuffleDigits());
    setStatusMessage("ui.sqTool.randomized");
  }

  function handleClearDigits() {
    setTopDigits(Array(10).fill(null));
    setLeftDigits(Array(10).fill(null));
    setStatusMessage("ui.sqTool.cleared");
  }

  function handleResetBoard() {
    setCells(Array(100).fill(""));
    setTopDigits(Array(10).fill(null));
    setLeftDigits(Array(10).fill(null));
    setStatusMessage("ui.sqTool.reset");
  }

  async function handleCopyShareLink() {
    try {
      const encoded = encodeSquaresState({
        topTeam,
        leftTeam,
        topDigits,
        leftDigits,
        cells,
        price: numericPrice,
      });
      const url = `${window.location.origin}${window.location.pathname}#board=${encoded}`;
      window.history.replaceState(null, "", `#board=${encoded}`);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setStatusMessage("ui.sqTool.copied");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setStatusMessage("ui.sqTool.copyFail");
    }
  }

  const digitsDrawn = topDigits.every((d) => d !== null) && leftDigits.every((d) => d !== null);

  return (
    <div className="space-y-6">
      <div className="no-print card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={topTeamId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              {t("ui.sqTool.topLabel")}
            </label>
            <input
              id={topTeamId}
              name="topTeam"
              type="text"
              maxLength={32}
              value={topTeam}
              onChange={(e) => setTopTeam(e.target.value)}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={leftTeamId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              {t("ui.sqTool.sideLabel")}
            </label>
            <input
              id={leftTeamId}
              name="leftTeam"
              type="text"
              maxLength={32}
              value={leftTeam}
              onChange={(e) => setLeftTeam(e.target.value)}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={playerId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              {t("ui.sqTool.nameLabel")}
            </label>
            <input
              id={playerId}
              name="activePlayer"
              type="text"
              maxLength={20}
              placeholder={t("ui.sqTool.namePlaceholder")}
              value={activePlayer}
              onChange={(e) => setActivePlayer(e.target.value)}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={priceId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              {t("ui.sqTool.priceLabel")}
            </label>
            <input
              id={priceId}
              name="pricePerSquare"
              type="text"
              inputMode="decimal"
              value={pricePerSquare}
              onChange={(e) => setPricePerSquare(e.target.value.replace(/[^0-9.]/g, ""))}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleRandomizeDigits} className="btn-primary min-h-12 inline-flex items-center gap-2 text-sm">
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            {digitsDrawn ? t("ui.sqTool.reshuffle") : t("ui.sqTool.draw")}
          </button>
          {digitsDrawn ? (
            <button type="button" onClick={handleClearDigits} className="btn-secondary min-h-12 text-sm">
              {t("ui.sqTool.hide")}
            </button>
          ) : null}
          <button type="button" onClick={() => void handleCopyShareLink()} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm">
            {copied ? <Check className="h-4 w-4 text-brand-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? t("ui.sqTool.linkCopied") : t("ui.sqTool.copyLink")}
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm">
            <Printer className="h-4 w-4" aria-hidden="true" />
            {t("ui.sqTool.print")}
          </button>
          <button type="button" onClick={handleResetBoard} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm text-brand-danger">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t("ui.sqTool.clear")}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-brand-muted">
          <p>
            <strong className="text-brand-text">{t("ui.sqTool.claimed", { count: claimedCount })}</strong> · {t("ui.sqTool.claimedHint")}
          </p>
          <p role="status" aria-live="polite" className="font-medium text-brand-primary">
            {statusMessage ? t(statusMessage) : null}
          </p>
        </div>
      </div>

      {/* Payout summary */}
      {numericPrice > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label={t("ui.sqTool.payouts")}>
          {[
            { label: t("ui.sqTool.pot"), value: payouts.totalPot, sub: t("ui.sqTool.potSub", { collected: payouts.collected.toLocaleString(tag), count: claimedCount }) },
            { label: t("ui.sqTool.q1"), value: payouts.q1, sub: t("ui.sqTool.q1Sub") },
            { label: t("ui.sqTool.half"), value: payouts.half, sub: t("ui.sqTool.halfSub") },
            { label: t("ui.sqTool.q3"), value: payouts.q3, sub: t("ui.sqTool.q3Sub") },
            { label: t("ui.sqTool.final"), value: payouts.final, sub: t("ui.sqTool.finalSub") },
          ].map((item) => (
            <div key={item.label} className="card !p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{item.label}</p>
              <p className="scoreboard-num mt-1 text-2xl text-brand-text">{item.value.toLocaleString(tag)}</p>
              <p className="text-xs text-brand-muted">{item.sub}</p>
            </div>
          ))}
        </section>
      ) : null}

      {/* 10x10 Printable & Interactive Grid */}
      <div className="print-sheet card !p-4 sm:!p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={headingId} className="font-display text-xl font-bold text-brand-text">
            {t("ui.sqTool.gridTitle", { top: topTeam || t("ui.sqTool.afc"), left: leftTeam || t("ui.sqTool.nfc") })}
          </h2>
          <p className="text-xs text-brand-muted">superbowl.gg/super-bowl/squares · {new Date("2027-02-14T12:00:00Z").toLocaleDateString(tag, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</p>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby={headingId}
          className="max-w-full overflow-x-auto rounded-xl border border-brand-border"
        >
          <table className="w-full min-w-[740px] border-separate border-spacing-0 text-center text-xs">
            <caption className="sr-only">
              {t("ui.sqTool.caption", { top: topTeam, left: leftTeam })}
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  colSpan={2}
                  rowSpan={2}
                  className="sticky left-0 top-0 z-20 border-b border-r border-brand-border bg-brand-nav p-2 text-left text-[11px] font-bold uppercase tracking-wide text-white"
                >
                  <div>{topTeam || t("ui.sqTool.top")} →</div>
                  <div className="mt-1 text-white/75">{leftTeam || t("ui.sqTool.left")} ↓</div>
                </th>
                <th
                  scope="colgroup"
                  colSpan={10}
                  className="border-b border-brand-border bg-brand-primary/15 px-2 py-2 font-display text-sm font-bold uppercase tracking-wider text-brand-text"
                >
                  {t("ui.sqTool.lastDigitScore", { team: topTeam || t("ui.sqTool.afc") })}
                </th>
              </tr>
              <tr>
                {topDigits.map((digit, col) => (
                  <th
                    key={col}
                    scope="col"
                    className="scoreboard-num sticky top-0 z-10 h-10 w-[8.5%] border-b border-r border-brand-border bg-brand-surface2 text-base font-bold text-brand-primary last:border-r-0"
                  >
                    {digit ?? "?"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leftDigits.map((digit, row) => (
                <tr key={row}>
                  {row === 0 ? (
                    <th
                      scope="rowgroup"
                      rowSpan={10}
                      className="w-8 border-r border-brand-border bg-brand-secondary/15 px-1 py-2 font-display text-xs font-bold uppercase tracking-wider text-brand-text"
                    >
                      <span className="inline-block [writing-mode:vertical-rl] rotate-180">
                        {t("ui.sqTool.lastDigit", { team: leftTeam || t("ui.sqTool.nfc") })}
                      </span>
                    </th>
                  ) : null}
                  <th
                    scope="row"
                    className="scoreboard-num sticky left-0 z-10 h-12 w-10 border-b border-r border-brand-border bg-brand-surface2 text-base font-bold text-brand-primary"
                  >
                    {digit ?? "?"}
                  </th>
                  {topDigits.map((_, col) => {
                    const index = row * 10 + col;
                    const occupant = cells[index] ?? "";
                    return (
                      <td
                        key={col}
                        className="h-12 border-b border-r border-brand-border p-0 align-middle last:border-r-0"
                      >
                        <button
                          type="button"
                          onClick={() => handleCellClick(index)}
                          aria-label={occupant ? t("ui.sqTool.cellClaimed", { row: row + 1, col: col + 1, name: occupant }) : t("ui.sqTool.cellEmpty", { row: row + 1, col: col + 1 })}
                          className={`flex h-full min-h-12 w-full items-center justify-center px-1 text-[11px] font-semibold transition hover:bg-brand-primary/10 ${
                            occupant ? "bg-brand-primary/10 text-brand-text" : "bg-brand-surface text-brand-muted"
                          }`}
                        >
                          <span className="line-clamp-2 break-words">{occupant || ""}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
