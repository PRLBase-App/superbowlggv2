"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "@/components/link";
import { ScoringInputs, SquaresRulesInputs, type SquaresRules } from "@/components/pool-actions";
import { SQUARES_PERIODS, type BracketScoring } from "@sbgg/core";
import { useI18n } from "@/i18n/client";

export interface OrganizerMember { userId: string; name: string; owner: boolean; paid: boolean; paymentNote: string | null }

async function send(url: string, method: "PATCH" | "DELETE", body?: unknown): Promise<boolean> {
  try {
    const response = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    return response.ok;
  } catch {
    return false;
  }
}

/** Organizer tools on the pool page: settings, members, payment tracker (SBGG+), print and delete. */
export function PoolOrganizer(props: {
  code: string;
  name: string;
  description: string | null;
  color: string | null;
  scoring: BracketScoring;
  scoringLocked: boolean;
  /** Squares pools: rules (editable until the board locks) and the draw button. */
  squares?: { rules: SquaresRules; locked: boolean; drawn: boolean; claimed: number };
  plus: boolean;
  salesOpen: boolean;
  members: OrganizerMember[];
}) {
  const { t, href } = useI18n();
  const router = useRouter();
  const [name, setName] = useState(props.name);
  const [description, setDescription] = useState(props.description ?? "");
  const [color, setColor] = useState(props.color ?? "#d4a537");
  const [scoring, setScoring] = useState(props.scoring);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [members, setMembers] = useState(props.members);
  const [rules, setRules] = useState(props.squares?.rules);
  const [drawing, setDrawing] = useState(false);
  const squares = props.squares;
  const rulesValid = !rules || SQUARES_PERIODS.reduce((total, period) => total + rules.payouts[period], 0) === 100;
  const base = `/api/pools/${props.code}`;

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    setState("saving");
    const ok = await send(base, "PATCH", {
      name,
      description: description.trim() || null,
      ...(props.plus ? { color } : {}),
      ...(squares ? (squares.locked || !rules ? {} : rules) : props.scoringLocked ? {} : { scoring }),
    });
    setState(ok ? "saved" : "error");
    if (ok) router.refresh();
  }

  async function updateMember(userId: string, patch: { paid?: boolean; paymentNote?: string | null }) {
    setMembers((current) => current.map((member) => (member.userId === userId ? { ...member, ...patch } : member)));
    if (!(await send(`${base}/members/${userId}`, "PATCH", patch))) setState("error");
  }

  async function remove(member: OrganizerMember) {
    if (!window.confirm(t("ui.pools.removeConfirm", { name: member.name }))) return;
    if (await send(`${base}/members/${member.userId}`, "DELETE")) {
      setMembers((current) => current.filter((row) => row.userId !== member.userId));
      router.refresh();
    } else setState("error");
  }

  async function drawNumbers() {
    if (!squares || !squares.claimed) {
      setState("error");
      return;
    }
    if (!window.confirm(t("ui.squares.drawConfirm"))) return;
    setDrawing(true);
    try {
      const response = await fetch(`${base}/squares/draw`, { method: "POST" });
      if (response.ok) router.refresh();
      else setState("error");
    } catch {
      setState("error");
    }
    setDrawing(false);
  }

  async function deletePool() {
    if (!window.confirm(t("ui.pools.deleteConfirm"))) return;
    if (await send(base, "DELETE")) router.push(href("/pools"));
    else setState("error");
  }

  return (
    <section aria-labelledby="pool-organizer" className="card space-y-6">
      <h2 id="pool-organizer" className="font-display text-xl font-bold text-brand-text">{t("ui.pools.organizerTitle")}</h2>

      <form onSubmit={saveSettings} className="space-y-4">
        <label className="block text-sm text-brand-muted">
          {t("ui.pools.name")}
          <input required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} className="input mt-1 w-full" />
        </label>
        <label className="block text-sm text-brand-muted">
          {t("ui.pools.notes")}
          <textarea maxLength={500} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="input mt-1 w-full" />
        </label>
        {squares && rules ? (
          <SquaresRulesInputs value={rules} onChange={setRules} disabled={squares.locked} />
        ) : (
          <div>
            <ScoringInputs value={scoring} onChange={setScoring} disabled={props.scoringLocked} />
            {props.scoringLocked ? <p className="mt-1 text-xs text-brand-muted">{t("ui.pools.scoringLocked")}</p> : null}
          </div>
        )}
        <div className="text-sm text-brand-muted">
          {props.plus ? (
            <label className="inline-flex items-center gap-3">
              {t("ui.pools.color")}
              <input type="color" value={color} onChange={(event) => setColor(event.target.value)} className="h-9 w-14 cursor-pointer rounded border border-brand-border bg-transparent" />
            </label>
          ) : (
            <p>
              {t("ui.pools.colorPlus")}{" "}
              {props.salesOpen ? <Link href="/plus" className="font-semibold text-brand-gold underline">{t("ui.pools.getPlus")}</Link> : null}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={state === "saving" || !rulesValid} className="btn-primary">{t("ui.pools.save")}</button>
          <span role="status" aria-live="polite" className={`text-sm ${state === "error" ? "text-red-400" : "text-brand-muted"}`}>
            {state === "saved" ? t("ui.pools.saved") : state === "error" ? t("ui.pools.error") : ""}
          </span>
        </div>
      </form>

      {squares && !squares.drawn ? (
        <div className="space-y-2 rounded-xl bg-brand-surface2 p-4 ring-1 ring-brand-border">
          <button type="button" onClick={drawNumbers} disabled={drawing || !squares.claimed} className="btn-secondary">{t("ui.squares.draw")}</button>
          <p className="text-xs text-brand-muted">{squares.claimed ? t("ui.squares.drawHint") : t("ui.squares.drawEmpty")}</p>
        </div>
      ) : null}

      <div className="space-y-2">
        <h3 className="font-semibold text-brand-text">{props.plus ? t("ui.pools.payments") : t("ui.pools.members")}</h3>
        <p className="text-xs text-brand-muted">
          {props.plus ? t("ui.pools.paymentsHint") : t("ui.pools.paymentsPlus")}{" "}
          {!props.plus && props.salesOpen ? <Link href="/plus" className="font-semibold text-brand-gold underline">{t("ui.pools.getPlus")}</Link> : null}
        </p>
        <ul className="divide-y divide-brand-border/60">
          {members.map((member) => (
            <li key={member.userId} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className="min-w-[8rem] flex-1 font-medium text-brand-text">
                {member.name}
                {member.owner ? <span className="ml-1 text-xs text-brand-muted">({t("ui.pools.you")})</span> : null}
              </span>
              {props.plus ? (
                <>
                  <label className="inline-flex items-center gap-1.5 text-brand-muted">
                    <input type="checkbox" checked={member.paid} onChange={(event) => updateMember(member.userId, { paid: event.target.checked })} />
                    {t("ui.pools.paid")}
                  </label>
                  <input
                    aria-label={`${t("ui.pools.note")}: ${member.name}`}
                    placeholder={t("ui.pools.note")}
                    maxLength={200}
                    defaultValue={member.paymentNote ?? ""}
                    onBlur={(event) => {
                      const next = event.target.value.trim() || null;
                      if (next !== member.paymentNote) void updateMember(member.userId, { paymentNote: next });
                    }}
                    className="input w-40 py-1 text-xs"
                  />
                </>
              ) : null}
              {member.owner ? null : (
                <button type="button" onClick={() => remove(member)} className="text-xs text-brand-muted underline hover:text-red-400">{t("ui.pools.remove")}</button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-border/60 pt-4">
        {props.plus ? <Link href={`/pools/${props.code}/print`} className="btn-secondary">{t("ui.pools.print")}</Link> : <span />}
        <button type="button" onClick={deletePool} className="text-sm text-red-400 underline">{t("ui.pools.deletePool")}</button>
      </div>
    </section>
  );
}
