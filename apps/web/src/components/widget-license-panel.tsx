"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_LICENSE_DOMAINS } from "@/lib/embed";
import { trackEvent } from "@/lib/pick-store";

const DEFAULT_ACCENT = "#3676ce";

/** SBGG+ members: the domains and color for unbranded widgets. */
export function WidgetLicensePanel({ initial }: { initial: { domains: string[]; accent: string | null } | null }) {
  const router = useRouter();
  const [domains, setDomains] = useState<string[]>(() => Array.from({ length: MAX_LICENSE_DOMAINS }, (_, index) => initial?.domains[index] ?? ""));
  const [useAccent, setUseAccent] = useState(Boolean(initial?.accent));
  const [accent, setAccent] = useState(initial?.accent ?? DEFAULT_ACCENT);
  const [state, setState] = useState<{ kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string }>({ kind: "idle" });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setState({ kind: "saving" });
    try {
      const response = await fetch("/api/widgets/license", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domains, accent: useAccent ? accent : null }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; license?: { domains: string[] } };
      if (!response.ok || !data.license) {
        setState({ kind: "error", message: data.error ?? "Could not save. Try again." });
        return;
      }
      setDomains(Array.from({ length: MAX_LICENSE_DOMAINS }, (_, index) => data.license!.domains[index] ?? ""));
      setState({ kind: "saved" });
      trackEvent("widget_license_saved", { domains: data.license.domains.length });
      router.refresh();
    } catch {
      setState({ kind: "error", message: "Could not save. Try again." });
    }
  }

  return (
    <form onSubmit={save} className="card space-y-4" aria-labelledby="widget-license-title">
      <div>
        <h2 id="widget-license-title" className="font-display text-xl font-semibold text-brand-text">
          Your widget license <span className="ml-1 rounded bg-amber-400 px-1.5 py-0.5 align-middle text-[10px] font-black uppercase text-slate-950">SBGG+</span>
        </h2>
        <p className="mt-1 text-sm text-brand-muted">
          Widgets on these sites show no superbowl.gg logo, footer link or &quot;Powered by&quot; line, and use your color. Subdomains are included. Everywhere else the same code shows the normal branded widget.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {domains.map((value, index) => (
          <label key={index} className="block space-y-1 text-xs font-semibold uppercase tracking-wide text-brand-muted">
            <span>Domain {index + 1}</span>
            <input
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder={index === 0 ? "example.com" : "optional"}
              value={value}
              onChange={(event) => setDomains((current) => current.map((entry, i) => (i === index ? event.target.value : entry)))}
              className="block min-h-11 w-full rounded-xl border border-brand-border bg-brand-surface px-3 text-sm font-medium normal-case text-brand-text"
            />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-brand-text">
          <input type="checkbox" checked={useAccent} onChange={(event) => setUseAccent(event.target.checked)} />
          Use my color
        </label>
        <input
          type="color"
          aria-label="Widget color"
          value={accent}
          disabled={!useAccent}
          onChange={(event) => setAccent(event.target.value)}
          className="h-9 w-14 cursor-pointer rounded border border-brand-border bg-brand-surface disabled:cursor-not-allowed disabled:opacity-40"
        />
        <span className="font-mono text-xs text-brand-muted">{useAccent ? accent : "default blue"}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={state.kind === "saving"}>
          {state.kind === "saving" ? "Saving…" : "Save license"}
        </button>
        <span role="status" className={`text-sm ${state.kind === "error" ? "text-brand-danger" : "text-brand-success"}`}>
          {state.kind === "saved" ? "Saved. Copy the code above again if you had not used a licensed snippet yet." : state.kind === "error" ? state.message : ""}
        </span>
      </div>
      <p className="text-xs text-brand-muted">Changes reach widgets that are already embedded within a few minutes.</p>
    </form>
  );
}
