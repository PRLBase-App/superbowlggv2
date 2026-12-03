"use client";

import { useId, useMemo, useState } from "react";
import {
  calculatePayout,
  compareMarketVsBook,
  formatAmerican,
  fromAmerican,
  fromCents,
  fromDecimal,
  removeVig,
  type ConvertedOdds,
} from "@/lib/odds-math";

const PRESETS = [
  { label: "-110 (Standard spread)", american: "-110" },
  { label: "-150 (60¢ favorite)", american: "-150" },
  { label: "+150 (40¢ underdog)", american: "+150" },
  { label: "+250 (28.6¢ dog)", american: "+250" },
  { label: "-250 (71.4¢ fav)", american: "-250" },
];

export function NflOddsCalculator() {
  const americanId = useId();
  const decimalId = useId();
  const centsId = useId();
  const stakeId = useId();
  const sideAId = useId();
  const sideBId = useId();
  const bookEdgeId = useId();
  const marketEdgeId = useId();

  const [americanInput, setAmericanInput] = useState("-110");
  const [decimalInput, setDecimalInput] = useState("1.909");
  const [centsInput, setCentsInput] = useState("52.4");
  const [stakeInput, setStakeInput] = useState("100");
  const [converted, setConverted] = useState<ConvertedOdds | null>(() => fromAmerican(-110));

  const [vigSideA, setVigSideA] = useState("-110");
  const [vigSideB, setVigSideB] = useState("-110");

  const [edgeBook, setEdgeBook] = useState("-150");
  const [edgeCents, setEdgeCents] = useState("56");

  function syncFrom(result: ConvertedOdds | null, source: "american" | "decimal" | "cents") {
    setConverted(result);
    if (!result) return;
    if (source !== "american") setAmericanInput(formatAmerican(result.american));
    if (source !== "decimal") setDecimalInput(String(result.decimal));
    if (source !== "cents") setCentsInput(String(result.predictionCents));
  }

  function onAmericanChange(val: string) {
    setAmericanInput(val);
    const num = Number.parseFloat(val);
    syncFrom(Number.isFinite(num) ? fromAmerican(num) : null, "american");
  }

  function onDecimalChange(val: string) {
    setDecimalInput(val);
    const num = Number.parseFloat(val);
    syncFrom(Number.isFinite(num) ? fromDecimal(num) : null, "decimal");
  }

  function onCentsChange(val: string) {
    setCentsInput(val);
    const num = Number.parseFloat(val);
    syncFrom(Number.isFinite(num) ? fromCents(num) : null, "cents");
  }

  const stakeNum = Number.parseFloat(stakeInput);
  const payout = useMemo(
    () => (converted && Number.isFinite(stakeNum) ? calculatePayout(stakeNum, converted.decimal) : null),
    [converted, stakeNum],
  );

  const noVig = useMemo(() => {
    const a = Number.parseFloat(vigSideA);
    const b = Number.parseFloat(vigSideB);
    return Number.isFinite(a) && Number.isFinite(b) ? removeVig(a, b) : null;
  }, [vigSideA, vigSideB]);

  const edge = useMemo(() => {
    const book = Number.parseFloat(edgeBook);
    const cents = Number.parseFloat(edgeCents);
    return Number.isFinite(book) && Number.isFinite(cents) ? compareMarketVsBook(book, cents) : null;
  }, [edgeBook, edgeCents]);

  return (
    <div className="space-y-8">
      {/* 1. Odds & Prediction Market Converter */}
      <section className="card space-y-5" aria-labelledby="converter-heading">
        <div>
          <h2 id="converter-heading" className="font-display text-2xl font-semibold text-brand-text">
            1. Odds &amp; Prediction Market Converter
          </h2>
          <p className="mt-1 text-sm text-brand-muted">
            Enter any value below to convert between American NFL odds, Decimal odds, Fractional odds and Polymarket / prediction-market cent prices.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onAmericanChange(preset.american)}
              className="tab min-h-11 bg-brand-surface2 text-xs ring-1 ring-brand-border hover:border-brand-primary"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={americanId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              American odds (e.g. -110, +150)
            </label>
            <input
              id={americanId}
              name="american"
              type="text"
              inputMode="text"
              value={americanInput}
              onChange={(e) => onAmericanChange(e.target.value)}
              className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={decimalId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Decimal odds (e.g. 1.91)
            </label>
            <input
              id={decimalId}
              name="decimal"
              type="text"
              inputMode="decimal"
              value={decimalInput}
              onChange={(e) => onDecimalChange(e.target.value)}
              className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={centsId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Prediction market price (¢ / %)
            </label>
            <input
              id={centsId}
              name="cents"
              type="text"
              inputMode="decimal"
              value={centsInput}
              onChange={(e) => onCentsChange(e.target.value)}
              className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={stakeId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Stake / Position size ($)
            </label>
            <input
              id={stakeId}
              name="stake"
              type="text"
              inputMode="decimal"
              value={stakeInput}
              onChange={(e) => setStakeInput(e.target.value.replace(/[^0-9.]/g, ""))}
              className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
        </div>

        {converted ? (
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-live="polite">
            <div className="rounded-xl border border-brand-border bg-brand-surface2 p-3.5">
              <dt className="text-xs font-semibold uppercase text-brand-muted">Implied probability</dt>
              <dd className="scoreboard-num mt-1 text-2xl text-brand-primary">{(converted.impliedProbability * 100).toFixed(1)}%</dd>
            </div>
            <div className="rounded-xl border border-brand-border bg-brand-surface2 p-3.5">
              <dt className="text-xs font-semibold uppercase text-brand-muted">Share price (cents)</dt>
              <dd className="scoreboard-num mt-1 text-2xl text-brand-text">{converted.predictionCents.toFixed(1)}¢</dd>
            </div>
            <div className="rounded-xl border border-brand-border bg-brand-surface2 p-3.5">
              <dt className="text-xs font-semibold uppercase text-brand-muted">Fractional odds</dt>
              <dd className="scoreboard-num mt-1 text-2xl text-brand-text">{converted.fractional}</dd>
            </div>
            <div className="rounded-xl border border-brand-border bg-brand-surface2 p-3.5">
              <dt className="text-xs font-semibold uppercase text-brand-muted">Net profit</dt>
              <dd className="scoreboard-num mt-1 text-2xl text-brand-success">
                {payout ? `$${payout.profit.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-brand-border bg-brand-surface2 p-3.5">
              <dt className="text-xs font-semibold uppercase text-brand-muted">Total payout</dt>
              <dd className="scoreboard-num mt-1 text-2xl text-brand-text">
                {payout ? `$${payout.totalReturn.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
              </dd>
            </div>
          </dl>
        ) : (
          <p role="status" className="text-sm text-brand-danger">
            Enter valid odds (American odds must be ≤ -100 or ≥ +100; decimal &gt; 1.00; prediction market 1¢–99¢).
          </p>
        )}
      </section>

      {/* 2. Prediction Market vs Sportsbook Edge Comparator */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-4" aria-labelledby="edge-heading">
          <div>
            <h2 id="edge-heading" className="font-display text-xl font-semibold text-brand-text">
              2. Prediction Market vs. Sportsbook Edge
            </h2>
            <p className="mt-1 text-sm text-brand-muted">
              Compare an NFL sportsbook moneyline against a live Polymarket share price to spot price gaps.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={bookEdgeId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
                Sportsbook American line
              </label>
              <input
                id={bookEdgeId}
                name="edgeBook"
                type="text"
                value={edgeBook}
                onChange={(e) => setEdgeBook(e.target.value)}
                className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={marketEdgeId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
                Prediction market price (¢)
              </label>
              <input
                id={marketEdgeId}
                name="edgeCents"
                type="text"
                inputMode="decimal"
                value={edgeCents}
                onChange={(e) => setEdgeCents(e.target.value.replace(/[^0-9.]/g, ""))}
                className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
              />
            </div>
          </div>
          {edge ? (
            <div className="rounded-xl border border-brand-border bg-brand-surface2 p-4 text-sm space-y-2" aria-live="polite">
              <div className="flex justify-between">
                <span className="text-brand-muted">Sportsbook implied probability</span>
                <strong className="scoreboard-num text-brand-text">{(edge.sportsbookImplied * 100).toFixed(1)}%</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Prediction market price ({edgeCents}¢)</span>
                <strong className="scoreboard-num text-brand-text">
                  {(edge.marketImplied * 100).toFixed(1)}% ({formatAmerican(edge.predictionMarketAmerican)})
                </strong>
              </div>
              <div className="flex justify-between border-t border-brand-border pt-2">
                <span className="font-semibold text-brand-text">Implied price gap</span>
                <strong className={`scoreboard-num text-base ${edge.edgePercentagePoints > 0 ? "text-brand-success" : edge.edgePercentagePoints < 0 ? "text-brand-danger" : "text-brand-text"}`}>
                  {edge.edgePercentagePoints > 0 ? `+${edge.edgePercentagePoints.toFixed(1)} pp cheaper on market` : edge.edgePercentagePoints < 0 ? `${Math.abs(edge.edgePercentagePoints).toFixed(1)} pp cheaper at sportsbook` : "Even (0.0 pp)"}
                </strong>
              </div>
            </div>
          ) : (
            <p className="text-sm text-brand-muted">Enter a valid American line and market cent price (1–99).</p>
          )}
        </section>

        {/* 3. No-Vig / Hold Calculator */}
        <section className="card space-y-4" aria-labelledby="vig-heading">
          <div>
            <h2 id="vig-heading" className="font-display text-xl font-semibold text-brand-text">
              3. Sportsbook Hold &amp; Fair No-Vig Odds
            </h2>
            <p className="mt-1 text-sm text-brand-muted">
              Enter both sides of a two-way NFL spread, total or moneyline to calculate the house margin (vig) and fair probability.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={sideAId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
                Side A (American odds)
              </label>
              <input
                id={sideAId}
                name="vigSideA"
                type="text"
                value={vigSideA}
                onChange={(e) => setVigSideA(e.target.value)}
                className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={sideBId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
                Side B (American odds)
              </label>
              <input
                id={sideBId}
                name="vigSideB"
                type="text"
                value={vigSideB}
                onChange={(e) => setVigSideB(e.target.value)}
                className="scoreboard-num min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
              />
            </div>
          </div>
          {noVig ? (
            <div className="rounded-xl border border-brand-border bg-brand-surface2 p-4 text-sm space-y-2" aria-live="polite">
              <div className="flex justify-between">
                <span className="text-brand-muted">Sportsbook hold (vig)</span>
                <strong className="scoreboard-num text-brand-warning">{noVig.holdPercent.toFixed(2)}%</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Side A fair no-vig probability</span>
                <strong className="scoreboard-num text-brand-text">
                  {(noVig.sideAFairProb * 100).toFixed(1)}% ({formatAmerican(noVig.sideAFairAmerican)})
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Side B fair no-vig probability</span>
                <strong className="scoreboard-num text-brand-text">
                  {(noVig.sideBFairProb * 100).toFixed(1)}% ({formatAmerican(noVig.sideBFairAmerican)})
                </strong>
              </div>
            </div>
          ) : (
            <p className="text-sm text-brand-muted">Enter two valid American odds lines (e.g. -110 and -110).</p>
          )}
        </section>
      </div>
    </div>
  );
}
