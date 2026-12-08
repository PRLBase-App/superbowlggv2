"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/client";

export interface BoardMessage { id: string; name: string; body: string; when: string; canDelete: boolean }

/** Message board for pools run by an SBGG+ organizer. */
export function PoolBoard({ code, messages }: { code: string; messages: BoardMessage[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/pools/${code}/messages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
      if (response.ok) {
        setBody("");
        router.refresh();
      } else setError(response.status === 429 ? t("ui.pools.slowDown") : t("ui.pools.error"));
    } catch {
      setError(t("ui.pools.error"));
    }
    setBusy(false);
  }

  async function remove(id: string) {
    const response = await fetch(`/api/pools/${code}/messages?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) router.refresh();
    else setError(t("ui.pools.error"));
  }

  return (
    <div className="space-y-4">
      <form onSubmit={post} className="flex flex-col gap-2 sm:flex-row">
        <input value={body} onChange={(event) => setBody(event.target.value)} maxLength={500} placeholder={t("ui.pools.message")} aria-label={t("ui.pools.message")} className="input flex-1" />
        <button type="submit" disabled={busy || !body.trim()} className="btn-primary">{t("ui.pools.post")}</button>
      </form>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      {messages.length ? (
        <ul className="space-y-3">
          {messages.map((message) => (
            <li key={message.id} className="rounded-xl bg-brand-surface2 px-4 py-3 ring-1 ring-brand-border">
              <p className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-brand-muted">
                <span><span className="font-semibold text-brand-text">{message.name}</span> · {message.when}</span>
                {message.canDelete ? <button type="button" onClick={() => remove(message.id)} className="underline hover:text-red-400">{t("ui.pools.delete")}</button> : null}
              </p>
              <p className="mt-1 whitespace-pre-line break-words text-sm text-brand-text">{message.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-brand-muted">{t("ui.pools.boardEmpty")}</p>
      )}
    </div>
  );
}
