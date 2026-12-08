"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/link";
import { FREE_ALERT_TYPES, type AlertKind, type AlertLocale } from "@sbgg/core";
import { trackEvent } from "@/lib/pick-store";

interface TeamOption { id: string; name: string; shortName: string; abbreviation: string; group: string }

const TYPE_ORDER: AlertKind[] = ["KICKOFF", "FINAL", "SCORE", "LEAD_CHANGE", "CLOSE_GAME", "RED_ZONE", "INJURY", "CLINCH", "ODDS_MOVE"];
const TYPE_LABEL: Record<AlertKind, { title: string; body: string }> = {
  KICKOFF: { title: "Kickoff", body: "15 minutes before kickoff, with the TV channel." },
  FINAL: { title: "Final score", body: "As soon as the game ends." },
  SCORE: { title: "Every score", body: "Touchdowns, field goals and safeties with the play." },
  LEAD_CHANGE: { title: "Lead changes", body: "When the lead changes hands (also if you skip every score)." },
  CLOSE_GAME: { title: "Close finish", body: "One-score game with five minutes or less left." },
  RED_ZONE: { title: "Red zone", body: "A drive reaches the 20-yard line." },
  INJURY: { title: "Injury report", body: "Players added or changed on the official injury report." },
  CLINCH: { title: "Clinch & elimination", body: "Playoff berth, division title, bye, home field or elimination." },
  ODDS_MOVE: { title: "Playoff odds swings", body: "Playoff chances move by 15 points or more." },
};
const LANGUAGES: Array<{ value: AlertLocale; label: string }> = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "pt", label: "Português" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
];

export function AlertSettings(props: {
  botUsername: string;
  linked: boolean;
  telegramUsername: string | null;
  paused: boolean;
  plus: boolean;
  salesOpen: boolean;
  initial: { teamIds: string[]; types: AlertKind[]; spoilerFree: boolean; locale: AlertLocale };
  suggestedTeamId: string | null;
  saveSuggested: boolean;
  teams: TeamOption[];
}) {
  const { plus } = props;
  const [linked, setLinked] = useState(props.linked);
  const [username, setUsername] = useState(props.telegramUsername);
  const [paused, setPaused] = useState(props.paused);
  const [teamIds, setTeamIds] = useState(props.initial.teamIds);
  const [types, setTypes] = useState(props.initial.types);
  const [spoilerFree, setSpoilerFree] = useState(props.initial.spoilerFree);
  const [locale, setLocale] = useState(props.initial.locale);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error" | "plus"; text: string } | null>(null);
  const savedSuggested = useRef(false);

  async function save(patch: Record<string, unknown>): Promise<boolean> {
    setMessage(null);
    try {
      const response = await fetch("/api/alerts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
      if (response.status === 402) {
        setMessage({ tone: "plus", text: "More teams, more alert types and spoiler-free mode come with SBGG+." });
        return false;
      }
      if (!response.ok) throw new Error(String(response.status));
      setMessage({ tone: "ok", text: "Saved." });
      return true;
    } catch {
      setMessage({ tone: "error", text: "That did not save. Please try again." });
      return false;
    }
  }

  // Linked already, no teams yet, arrived from a team page: keep that team.
  useEffect(() => {
    if (props.saveSuggested && !savedSuggested.current) {
      savedSuggested.current = true;
      void save({ teamIds });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Waiting for the user to press Start in Telegram.
  useEffect(() => {
    if (!linkUrl || linked) return;
    const started = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - started > 10 * 60_000) return clearInterval(timer);
      const response = await fetch("/api/alerts", { cache: "no-store" }).catch(() => null);
      const body = (await response?.json().catch(() => null)) as { linked?: boolean; username?: string | null } | null;
      if (body?.linked) {
        clearInterval(timer);
        setLinked(true);
        setUsername(body.username ?? null);
        setPaused(false);
        setLinkUrl(null);
        setMessage({ tone: "ok", text: "Telegram is connected. Alerts are on." });
        trackEvent("alert_enabled", { teams: teamIds.length, plus });
      }
    }, 3_000);
    return () => clearInterval(timer);
  }, [linkUrl, linked, teamIds.length, plus]);

  async function connect() {
    setBusy(true);
    setMessage(null);
    // Open the tab inside the click so popup blockers allow it, then point it at the link.
    const tab = window.open("", "_blank");
    try {
      const response = await fetch("/api/alerts/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale, teamId: teamIds[0] ?? props.suggestedTeamId }) });
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!response.ok || !body.url) throw new Error(body.error ?? "failed");
      setLinkUrl(body.url);
      if (tab) {
        tab.opener = null;
        tab.location.href = body.url;
      }
    } catch {
      tab?.close();
      setMessage({ tone: "error", text: "The Telegram link could not be created. Please try again." });
    }
    setBusy(false);
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Telegram? Your teams and alert types are kept.")) return;
    setBusy(true);
    const response = await fetch("/api/alerts", { method: "DELETE" }).catch(() => null);
    if (response?.ok) {
      setLinked(false);
      setUsername(null);
      setPaused(false);
      setMessage({ tone: "ok", text: "Telegram disconnected." });
    } else {
      setMessage({ tone: "error", text: "That did not work. Please try again." });
    }
    setBusy(false);
  }

  async function toggleTeam(id: string) {
    const next = teamIds.includes(id) ? teamIds.filter((team) => team !== id) : plus ? [...teamIds, id] : [id];
    const before = teamIds;
    setTeamIds(next);
    if (!(await save({ teamIds: next }))) setTeamIds(before);
  }

  async function toggleType(type: AlertKind) {
    const next = types.includes(type) ? types.filter((item) => item !== type) : [...types, type];
    const before = types;
    setTypes(next);
    if (!(await save({ types: next }))) setTypes(before);
  }

  const groups = props.teams.reduce<Record<string, TeamOption[]>>((acc, team) => {
    (acc[team.group] ??= []).push(team);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-brand-text">Telegram</h2>
          {linked ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${paused ? "bg-brand-surface2 text-brand-muted ring-1 ring-brand-border" : "bg-emerald-500/15 text-emerald-400"}`}>{paused ? "Paused" : "On"}</span> : null}
        </div>
        {linked ? (
          <>
            <p className="text-sm text-brand-muted">
              Connected{username ? <> as <span className="font-semibold text-brand-text">@{username}</span></> : null}. Alerts come from{" "}
              <a href={`https://t.me/${props.botUsername}`} target="_blank" rel="noopener noreferrer" className="underline">@{props.botUsername}</a>.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" disabled={busy} onClick={async () => { const next = !paused; if (await save({ paused: next })) setPaused(next); }}>
                {paused ? "Resume alerts" : "Pause alerts"}
              </button>
              <button type="button" className="btn-ghost" disabled={busy} onClick={disconnect}>Disconnect</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-brand-muted">
              Connect your Telegram account once. Telegram opens a chat with @{props.botUsername}: press <b>Start</b> and you are done.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-primary" disabled={busy} onClick={connect}>{busy ? "Opening Telegram…" : "Connect Telegram"}</button>
              {linkUrl ? <a href={linkUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">Open Telegram again</a> : null}
            </div>
            {linkUrl ? <p role="status" className="text-sm text-brand-muted">Waiting for you to press Start in Telegram… This page updates by itself.</p> : null}
          </>
        )}
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="font-display text-xl font-bold text-brand-text">Teams</h2>
          <p className="text-sm text-brand-muted">{plus ? "Pick as many teams as you like." : "Free: one team. Pick another to switch."}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {Object.entries(groups).map(([group, members]) => (
            <div key={group}>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-brand-muted">{group}</p>
              <div className="flex flex-wrap gap-1.5">
                {members.map((team) => {
                  const on = teamIds.includes(team.id);
                  return (
                    <button
                      key={team.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleTeam(team.id)}
                      title={team.name}
                      className={`rounded-full border px-3 py-1 text-sm font-semibold transition ${on ? "border-brand-primary bg-brand-primary text-white" : "border-brand-border text-brand-text hover:border-brand-primary"}`}
                    >
                      {team.shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-display text-xl font-bold text-brand-text">Alerts</h2>
        <ul className="space-y-2">
          {TYPE_ORDER.map((type) => {
            const locked = !plus && !FREE_ALERT_TYPES.includes(type);
            const hidden = spoilerFree && !["KICKOFF", "FINAL", "INJURY"].includes(type);
            return (
              <li key={type}>
                <label className={`flex items-start gap-3 ${locked || hidden ? "opacity-60" : "cursor-pointer"}`}>
                  <input type="checkbox" className="mt-1" checked={types.includes(type) && !locked} disabled={locked || hidden} onChange={() => toggleType(type)} />
                  <span>
                    <span className="font-semibold text-brand-text">{TYPE_LABEL[type].title}</span>
                    {locked ? <span className="ml-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-950">SBGG+</span> : null}
                    <span className="block text-sm text-brand-muted">{TYPE_LABEL[type].body}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <label className={`flex items-start gap-3 border-t border-brand-border pt-3 ${plus ? "cursor-pointer" : "opacity-60"}`}>
          <input type="checkbox" className="mt-1" checked={spoilerFree} disabled={!plus} onChange={async () => { const next = !spoilerFree; setSpoilerFree(next); if (!(await save({ spoilerFree: next }))) setSpoilerFree(!next); }} />
          <span>
            <span className="font-semibold text-brand-text">Spoiler-free</span>
            {!plus ? <span className="ml-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-950">SBGG+</span> : null}
            <span className="block text-sm text-brand-muted">No scores in any alert: kickoff, injury news and a &quot;game over&quot; note with a worth-watching rating instead of the result. Also hides scores across superbowl.gg.</span>
          </span>
        </label>
        <label className="flex flex-wrap items-center gap-3 border-t border-brand-border pt-3 text-sm">
          <span className="font-semibold text-brand-text">Message language</span>
          <select className="rounded-lg border border-brand-border bg-brand-surface px-2 py-1 text-brand-text" value={locale} onChange={async (event) => { const next = event.target.value as AlertLocale; const before = locale; setLocale(next); if (!(await save({ locale: next }))) setLocale(before); }}>
            {LANGUAGES.map((language) => <option key={language.value} value={language.value}>{language.label}</option>)}
          </select>
        </label>
      </section>

      {message ? (
        <p role="status" className={`text-sm ${message.tone === "error" ? "text-red-400" : message.tone === "plus" ? "text-brand-gold" : "text-emerald-400"}`}>
          {message.text} {message.tone === "plus" && props.salesOpen ? <Link href="/plus" className="font-semibold underline">Get SBGG+</Link> : null}
        </p>
      ) : null}
      {!plus && props.salesOpen ? (
        <p className="text-sm text-brand-muted">
          Free alerts cover one team with kickoff and final score. <Link href="/plus" className="font-semibold text-brand-gold underline">SBGG+</Link> adds every team, every alert type and spoiler-free mode.
        </p>
      ) : null}
    </div>
  );
}
