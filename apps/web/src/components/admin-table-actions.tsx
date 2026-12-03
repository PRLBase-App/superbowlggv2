"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface AdminAction {
  label: string;
  action: string;
  payload: Record<string, unknown>;
  tone?: "default" | "primary" | "danger";
  confirm?: string;
}

const DANGER_LABELS = /^(suspend|revoke|cancel|archive|disable|void|−)/i;
const PRIMARY_LABELS = /^(activate|enable|approve|unsuspend|sync|run)/i;

export function AdminTableActions({ actions }: { actions: AdminAction[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run(a: AdminAction) {
    const payload = { ...a.payload };
    if (a.action === "prediction.void") {
      const reason = window.prompt("Reason for voiding this prediction:", "Incorrect or unavailable provider result");
      if (!reason) return;
      payload.reason = reason;
    } else if (a.confirm && !window.confirm(a.confirm)) {
      return;
    }

    setBusy(a.label);
    setErr(null);
    setOkMsg(null);
    try {
      const res = await fetch("/api/admin/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: a.action, requestId: crypto.randomUUID(), ...payload }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErr(body.error ?? "Action failed");
      } else {
        setOkMsg(`${a.label} saved`);
        router.refresh();
        window.setTimeout(() => setOkMsg(null), 2500);
      }
    } catch {
      setErr("Network error — try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {actions.map((a) => {
        const tone = a.tone ?? (DANGER_LABELS.test(a.label) ? "danger" : PRIMARY_LABELS.test(a.label) ? "primary" : "default");
        const style =
          tone === "primary"
            ? "border-brand-primary/35 bg-brand-primary/10 text-brand-primary hover:bg-brand-primary/15"
            : tone === "danger"
              ? "border-brand-danger/35 bg-brand-danger/5 text-brand-danger hover:bg-brand-danger/12"
              : "border-brand-border bg-brand-surface2 text-brand-text hover:border-brand-primary/50";
        return (
          <button
            key={a.label}
            type="button"
            className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${style}`}
            disabled={busy !== null}
            onClick={() => void run(a)}
          >
            {busy === a.label ? "Working…" : a.label}
          </button>
        );
      })}
      {okMsg ? <span role="status" className="text-xs font-medium text-brand-success">{okMsg}</span> : null}
      {err ? <span role="alert" className="text-xs font-medium text-brand-danger">{err}</span> : null}
    </div>
  );
}
