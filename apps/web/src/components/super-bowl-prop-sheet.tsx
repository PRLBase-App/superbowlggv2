"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Plus, Printer, RotateCcw, Trophy } from "lucide-react";
import { SUPER_BOWL_PARTY_PROPS, type PartyPropItem } from "@/lib/super-bowl-tools";

const STORAGE_KEY = "sbgg.superbowl-lxi-props.v1";

export function SuperBowlPropSheet() {
  const nameId = useId();
  const customQId = useId();
  const customOptId = useId();

  const [guestName, setGuestName] = useState("");
  const [mode, setMode] = useState<"guest" | "host">("guest");
  const [customProps, setCustomProps] = useState<PartyPropItem[]>([]);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [newQuestion, setNewQuestion] = useState("");
  const [newOptions, setNewOptions] = useState("Yes, No");
  const [statusMessage, setStatusMessage] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            guestName?: string;
            customProps?: PartyPropItem[];
            picks?: Record<string, string>;
            answers?: Record<string, string>;
          };
          if (typeof parsed.guestName === "string") setGuestName(parsed.guestName);
          if (Array.isArray(parsed.customProps)) setCustomProps(parsed.customProps);
          if (parsed.picks && typeof parsed.picks === "object") setPicks(parsed.picks);
          if (parsed.answers && typeof parsed.answers === "object") setAnswers(parsed.answers);
        }
      } catch {
        /* ignore storage errors */
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ guestName, customProps, picks, answers }));
    } catch {
      /* ignore storage errors */
    }
  }, [hydrated, guestName, customProps, picks, answers]);

  const allProps = useMemo(() => [...SUPER_BOWL_PARTY_PROPS, ...customProps], [customProps]);
  const categories = useMemo(
    () => ["Pre-Game", "Game Action", "Halftime & Broadcast", "Post-Game"] as const,
    [],
  );

  const stats = useMemo(() => {
    let picked = 0;
    let graded = 0;
    let earned = 0;
    let maxPoints = 0;
    for (const item of allProps) {
      maxPoints += item.points;
      if (picks[item.id]) picked += 1;
      if (answers[item.id]) {
        graded += 1;
        if (picks[item.id] === answers[item.id]) earned += item.points;
      }
    }
    return { picked, graded, earned, maxPoints };
  }, [allProps, picks, answers]);

  function handleAddCustomProp(e: React.FormEvent) {
    e.preventDefault();
    const q = newQuestion.trim();
    const opts = newOptions
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    if (!q || opts.length < 2) {
      setStatusMessage("Enter a question and at least two comma-separated options.");
      return;
    }
    const id = `custom-${Date.now()}`;
    setCustomProps((prev) => [...prev, { id, category: "Game Action", question: q, options: opts, points: 1 }]);
    setNewQuestion("");
    setNewOptions("Yes, No");
    setStatusMessage("Added custom prop to your party sheet.");
  }

  function handleReset() {
    setPicks({});
    setAnswers({});
    setStatusMessage("Cleared all selections and answer key.");
  }

  return (
    <div className="space-y-6">
      <div className="no-print card space-y-4">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={nameId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Player / Guest name (prints at top of sheet)
            </label>
            <input
              id={nameId}
              name="guestName"
              type="text"
              maxLength={40}
              placeholder="Leave blank to print blank sheets for guests"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode("guest")}
              aria-pressed={mode === "guest"}
              className={mode === "guest" ? "btn-primary min-h-12 text-sm" : "btn-secondary min-h-12 text-sm"}
            >
              Guest picks ({stats.picked}/{allProps.length})
            </button>
            <button
              type="button"
              onClick={() => setMode("host")}
              aria-pressed={mode === "host"}
              className={mode === "host" ? "btn-primary min-h-12 text-sm" : "btn-secondary min-h-12 text-sm"}
            >
              Host answer key ({stats.graded}/{allProps.length})
            </button>
            <button type="button" onClick={() => window.print()} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm">
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print / PDF
            </button>
            <button type="button" onClick={handleReset} className="btn-secondary min-h-12 inline-flex items-center gap-2 text-sm text-brand-danger">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="inline-flex items-center gap-2 text-brand-muted">
            <Trophy className="h-4 w-4 text-brand-gold" aria-hidden="true" />
            <span>
              Score: <strong className="text-brand-text">{stats.earned}</strong> / {stats.maxPoints} pts
              {stats.graded > 0 ? ` (${stats.graded} props settled)` : " (mark official results in Host mode during the game)"}
            </span>
          </div>
          <p role="status" aria-live="polite" className="text-xs font-semibold text-brand-primary">
            {statusMessage}
          </p>
        </div>
      </div>

      {/* Printable & Interactive Prop Sheet */}
      <div className="print-sheet card space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-brand-border pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-brand-text">Super Bowl LXI Party Prop Sheet</h2>
            <p className="text-xs text-brand-muted">
              Name: <strong className="text-brand-text">{guestName || "____________________________"}</strong> · Feb 14, 2027 · SoFi Stadium · Max {stats.maxPoints} pts
            </p>
          </div>
          <span className="text-xs font-semibold text-brand-muted">superbowl.gg/super-bowl/prop-bets</span>
        </div>

        {categories.map((category) => {
          const items = allProps.filter((p) => p.category === category);
          if (!items.length) return null;
          return (
            <section key={category} className="space-y-3">
              <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-brand-primary">{category}</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {items.map((item, idx) => {
                  const currentVal = mode === "guest" ? picks[item.id] ?? "" : answers[item.id] ?? "";
                  const settled = Boolean(answers[item.id]);
                  const isCorrect = settled && picks[item.id] === answers[item.id];
                  const isWrong = settled && Boolean(picks[item.id]) && picks[item.id] !== answers[item.id];
                  return (
                    <fieldset
                      key={item.id}
                      className={`rounded-xl border p-3.5 ${
                        isCorrect
                          ? "border-brand-success bg-brand-success/5"
                          : isWrong
                            ? "border-brand-danger/50 bg-brand-danger/5"
                            : "border-brand-border bg-brand-surface2"
                      }`}
                    >
                      <legend className="px-1 text-sm font-semibold text-brand-text">
                        {idx + 1}. {item.question}{" "}
                        <span className="text-xs font-normal text-brand-muted">({item.points} pt{item.points === 1 ? "" : "s"})</span>
                      </legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {item.options.map((opt) => {
                          const radioId = `${item.id}-${mode}-${opt.replace(/\W+/g, "-")}`;
                          const checked = currentVal === opt;
                          const isOfficialAnswer = answers[item.id] === opt;
                          return (
                            <label
                              key={opt}
                              htmlFor={radioId}
                              className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${
                                checked
                                  ? "border-brand-primary bg-brand-primary/10 font-semibold text-brand-text"
                                  : "border-brand-border bg-brand-surface text-brand-muted hover:border-brand-primary/50"
                              }`}
                            >
                              <input
                                id={radioId}
                                type="radio"
                                name={`${mode}-${item.id}`}
                                value={opt}
                                checked={checked}
                                onChange={() => {
                                  if (mode === "guest") setPicks((prev) => ({ ...prev, [item.id]: opt }));
                                  else setAnswers((prev) => ({ ...prev, [item.id]: opt }));
                                }}
                                className="h-4 w-4 accent-[var(--sb-primary)]"
                              />
                              <span>
                                {opt}
                                {mode === "guest" && isOfficialAnswer ? " ✓" : ""}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Add custom party prop */}
      <form onSubmit={handleAddCustomProp} className="no-print card space-y-3" aria-label="Add custom prop question">
        <h3 className="font-display text-lg font-semibold text-brand-text">Add a custom party prop</h3>
        <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_auto] md:items-end">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={customQId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Question
            </label>
            <input
              id={customQId}
              name="question"
              type="text"
              maxLength={100}
              placeholder="e.g. Will a dog appear in the first commercial?"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={customOptId} className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Options (comma-separated)
            </label>
            <input
              id={customOptId}
              name="options"
              type="text"
              maxLength={100}
              value={newOptions}
              onChange={(e) => setNewOptions(e.target.value)}
              className="min-h-12 rounded-xl border border-brand-border bg-brand-surface2 px-3 text-base text-brand-text"
            />
          </div>
          <button type="submit" className="btn-primary min-h-12 inline-flex items-center justify-center gap-1.5 text-sm">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add prop
          </button>
        </div>
      </form>
    </div>
  );
}
