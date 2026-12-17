"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

async function send(url: string, method: "POST" | "PATCH", body?: unknown) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string; rosterIds?: number[]; id?: string; interested?: boolean; count?: number };
  return { ok: response.ok, status: response.status, data };
}

export function InterestButton({ listingId, initialInterested, initialCount, signedIn }: { listingId: string; initialInterested: boolean; initialCount: number; signedIn: boolean }) {
  const [interested, setInterested] = useState(initialInterested);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!signedIn) return <p className="text-sm text-brand-muted"><a className="font-semibold text-brand-primary underline" href="/auth/sign-in">Sign in</a> to show interest. The owner sees the number of people interested, never your details.</p>;
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={busy}
        className="btn-primary min-h-11"
        onClick={async () => {
          setBusy(true); setError(null);
          const result = await send(`/api/orphans/${listingId}/interest`, "POST");
          setBusy(false);
          if (!result.ok) return setError(result.data.error ?? "Could not update your interest");
          setInterested(Boolean(result.data.interested)); setCount(result.data.count ?? count);
        }}
      >
        {interested ? "Withdraw interest" : "I'm interested in this team"}
      </button>
      <p className="text-xs text-brand-muted">{count} {count === 1 ? "person" : "people"} interested</p>
      {error ? <p role="alert" className="text-sm text-brand-danger">{error}</p> : null}
    </div>
  );
}

export function CloseListingButton({ listingId }: { listingId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="btn-secondary min-h-11"
        onClick={async () => {
          if (!window.confirm("Close this listing? It will disappear from the exchange.")) return;
          const result = await send(`/api/orphans/${listingId}`, "PATCH", { status: "CLOSED" });
          if (!result.ok) return setError(result.data.error ?? "Could not close the listing");
          router.refresh();
        }}
      >
        Mark as claimed and close
      </button>
      {error ? <p role="alert" className="text-sm text-brand-danger">{error}</p> : null}
    </div>
  );
}

export function CreateOrphanForm() {
  const router = useRouter();
  const [league, setLeague] = useState("");
  const [teamName, setTeamName] = useState("");
  const [note, setNote] = useState("");
  const [rosterChoices, setRosterChoices] = useState<number[] | null>(null);
  const [rosterId, setRosterId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(null);
    const result = await send("/api/orphans", "POST", { league, teamName: teamName || undefined, note: note || undefined, rosterId: rosterId ?? undefined });
    setBusy(false);
    if (result.status === 422 && result.data.code === "CHOOSE_ROSTER" && result.data.rosterIds) {
      setRosterChoices(result.data.rosterIds);
      return setError(result.data.error ?? null);
    }
    if (!result.ok) return setError(result.data.error ?? "Could not create the listing");
    router.push(`/dynasty/orphans/${result.data.id}`);
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div>
        <label htmlFor="league" className="text-sm font-semibold text-brand-text">Sleeper league link or ID</label>
        <input id="league" required value={league} onChange={(event) => setLeague(event.target.value)} placeholder="https://sleeper.com/leagues/… or the ID" className="mt-1 w-full rounded-lg border border-brand-border bg-brand-surface p-2 text-sm" />
      </div>
      {rosterChoices ? (
        <div>
          <label htmlFor="roster" className="text-sm font-semibold text-brand-text">Which orphan team?</label>
          <select id="roster" value={rosterId ?? ""} onChange={(event) => setRosterId(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-brand-border bg-brand-surface p-2 text-sm">
            <option value="">Choose a roster</option>
            {rosterChoices.map((id) => <option key={id} value={id}>Roster {id}</option>)}
          </select>
        </div>
      ) : null}
      <div>
        <label htmlFor="team-name" className="text-sm font-semibold text-brand-text">Team name (optional)</label>
        <input id="team-name" value={teamName} onChange={(event) => setTeamName(event.target.value)} maxLength={60} className="mt-1 w-full rounded-lg border border-brand-border bg-brand-surface p-2 text-sm" />
      </div>
      <div>
        <label htmlFor="note" className="text-sm font-semibold text-brand-text">Note for applicants (optional)</label>
        <textarea id="note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={3} className="mt-1 w-full rounded-lg border border-brand-border bg-brand-surface p-2 text-sm" />
      </div>
      {error ? <p role="alert" className="text-sm text-brand-danger">{error}</p> : null}
      <button type="submit" disabled={busy} className="btn-primary min-h-11">{busy ? "Checking the league on Sleeper…" : "List this orphan team"}</button>
      <p className="text-xs text-brand-muted">We check the league on Sleeper before listing it. Superbowl.gg does not handle transfers, fees or contracts between managers; agree those inside the league.</p>
    </form>
  );
}
