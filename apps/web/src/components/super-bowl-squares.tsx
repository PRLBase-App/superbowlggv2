"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Check, Copy, Printer, RotateCcw, Shuffle } from "lucide-react";
import {
  calculateSquaresPayouts,
  decodeSquaresState,
  encodeSquaresState,
  shuffleDigits,
} from "@/lib/super-bowl-tools";

const STORAGE_KEY = "sbgg.superbowl-lxi-squares.v1";

export function SuperBowlSquaresBoard() {
  const headingId = useId();
  const topTeamId = useId();
  const leftTeamId = useId();
  const playerId = useId();
  const priceId = useId();

  const [topTeam, setTopTeam] = useState("AFC Champion");
  const [leftTeam, setLeftTeam] = useState("NFC Champion");
  const [activePlayer, setActivePlayer] = useState("");
  const [pricePerSquare, setPricePerSquare] = useState("10");
  const [topDigits, setTopDigits] = useState<Array<number | null>>(() => Array(10).fill(null));
  const [leftDigits, setLeftDigits] = useState<Array<number | null>>(() => Array(10).fill(null));
  const [cells, setCells] = useState<string[]>(() => Array(100).fill(""));
  const [statusMessage, setStatusMessage] = useState<string>("");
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
          setStatusMessage("Loaded shared Squares board from link.");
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
    setStatusMessage("Randomized 0–9 numbers for both teams.");
  }

  function handleClearDigits() {
    setTopDigits(Array(10).fill(null));
    setLeftDigits(Array(10).fill(null));
    setStatusMessage("Cleared row and column numbers.");
  }

  function handleResetBoard() {
    setCells(Array(100).fill(""));
    setTopDigits(Array(10).fill(null));
    setLeftDigits(Array(10).fill(null));
    setStatusMessage("Reset all 100 squares and numbers.");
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
      setStatusMessage("Copied shareable board link to clipboard.");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setStatusMessage("Could not copy automatically — copy the URL from your browser address bar.");
    }
  }

  const digitsDrawn = topDigits.every((d) => d !== null) && leftDigits.every((d) => d !== null);

  return (
    <div className="space-y-6">
      <div className="no-print card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={topTeamId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Top team (Columns)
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
              Side team (Rows)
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
              Name to assign on click
            </label>
            <input
              id={playerId}
              name="activePlayer"
              type="text"
              maxLength={20}
              placeholder="e.g. Alex (leave blank to erase)"
              value={activePlayer}
              onChange={(e) => setActivePlayer(e.target.value)}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={priceId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Points / entry per square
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
            {digitsDrawn ? "Re-shuffle 0–9 numbers" : "Draw random 0–9 numbers"}
          </button>
          {digitsDrawn ? (
            <button type="button" onClick={handleClearDigits} className="btn-secondary min-h-12 text-sm">
              Hide numbers
            </button>
          ) : null}
          <button type="button" onClick={() => void handleCopyShareLink()} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm">
            {copied ? <Check className="h-4 w-4 text-brand-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? "Link copied" : "Copy shareable link"}
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm">
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print / Save PDF
          </button>
          <button type="button" onClick={handleResetBoard} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm text-brand-danger">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Clear board
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-brand-muted">
          <p>
            <strong className="text-brand-text">{claimedCount}/100</strong> squares claimed · Type a guest&apos;s name above and tap squares to assign, or leave blank to print an empty sheet.
          </p>
          <p role="status" aria-live="polite" className="font-medium text-brand-primary">
            {statusMessage}
          </p>
        </div>
      </div>

      {/* Payout summary */}
      {numericPrice > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label="Quarter payout breakdown">
          {[
            { label: "Full 100-square pool", value: payouts.totalPot, sub: `${payouts.collected} from ${claimedCount} claimed` },
            { label: "Q1 (20%)", value: payouts.q1, sub: "End of 1st quarter" },
            { label: "Halftime (20%)", value: payouts.half, sub: "End of 2nd quarter" },
            { label: "Q3 (20%)", value: payouts.q3, sub: "End of 3rd quarter" },
            { label: "Final Score (40%)", value: payouts.final, sub: "Includes overtime" },
          ].map((item) => (
            <div key={item.label} className="card !p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{item.label}</p>
              <p className="scoreboard-num mt-1 text-2xl text-brand-text">{item.value.toLocaleString("en-US")}</p>
              <p className="text-xs text-brand-muted">{item.sub}</p>
            </div>
          ))}
        </section>
      ) : null}

      {/* 10x10 Printable & Interactive Grid */}
      <div className="print-sheet card !p-4 sm:!p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={headingId} className="font-display text-xl font-bold text-brand-text">
            Super Bowl LXI Squares · {topTeam || "AFC Champion"} vs {leftTeam || "NFC Champion"}
          </h2>
          <p className="text-xs text-brand-muted">superbowl.gg/super-bowl/squares · Feb 14, 2027</p>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby={headingId}
          className="max-w-full overflow-x-auto rounded-xl border border-brand-border"
        >
          <table className="w-full min-w-[740px] border-separate border-spacing-0 text-center text-xs">
            <caption className="sr-only">
              10 by 10 Super Bowl LXI Squares grid for {topTeam} across the top and {leftTeam} down the left.
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  colSpan={2}
                  rowSpan={2}
                  className="sticky left-0 top-0 z-20 border-b border-r border-brand-border bg-brand-nav p-2 text-left text-[11px] font-bold uppercase tracking-wide text-white"
                >
                  <div>{topTeam || "Top"} →</div>
                  <div className="mt-1 text-white/75">{leftTeam || "Left"} ↓</div>
                </th>
                <th
                  scope="colgroup"
                  colSpan={10}
                  className="border-b border-brand-border bg-brand-primary/15 px-2 py-2 font-display text-sm font-bold uppercase tracking-wider text-brand-text"
                >
                  {topTeam || "AFC Champion"} (Last digit of score)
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
                        {leftTeam || "NFC Champion"} (Last digit)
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
                          aria-label={`Row ${row + 1} column ${col + 1}${occupant ? `, claimed by ${occupant}` : ", empty square"}`}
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
