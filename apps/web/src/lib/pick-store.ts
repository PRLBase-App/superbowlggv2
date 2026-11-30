"use client";

import type { QuickSide } from "./quick-pick";

/**
 * Guest picks are kept only in this browser until the visitor creates an account.
 * They are published through the regular, server-validated /api/predictions route.
 */
export interface PendingPick {
  gameId: string;
  outcomeId: string;
  side: QuickSide;
  teamAbbr: string;
  kickoff: string;
  requestId: string;
  savedAt: number;
}

const KEY = "sbgg.pendingPicks.v1";
const EVENT = "sbgg:picks";

function newRequestId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    // RFC 4122 v4 shape so the API's uuid validation still accepts the fallback.
    const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  }
}

export function readPendingPicks(now = Date.now()): PendingPick[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as PendingPick[];
    // Picks for games that already kicked off can no longer be published.
    return Array.isArray(parsed) ? parsed.filter((pick) => pick && typeof pick.gameId === "string" && Date.parse(pick.kickoff) > now) : [];
  } catch {
    return [];
  }
}

function writePendingPicks(picks: PendingPick[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(picks));
  } catch {
    /* Storage can be unavailable in private modes; the pick simply is not remembered. */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function savePendingPick(pick: Omit<PendingPick, "requestId" | "savedAt">): PendingPick {
  const entry: PendingPick = { ...pick, requestId: newRequestId(), savedAt: Date.now() };
  writePendingPicks([...readPendingPicks().filter((existing) => existing.gameId !== pick.gameId), entry]);
  return entry;
}

export function clearPendingPicks(gameIds?: string[]): void {
  writePendingPicks(gameIds ? readPendingPicks().filter((pick) => !gameIds.includes(pick.gameId)) : []);
}

export function onPicksChanged(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export type PublishResult = { ok: true; id: string } | { ok: false; code: string; message: string };

/** One-tap defaults: medium confidence, one virtual unit, no analysis. */
export async function publishQuickPick(input: { gameId: string; outcomeId: string; requestId?: string }): Promise<PublishResult> {
  try {
    const response = await fetch("/api/predictions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "PROVIDER",
        clientRequestId: input.requestId ?? newRequestId(),
        gameId: input.gameId,
        marketOutcomeId: input.outcomeId,
        confidence: "MEDIUM",
        analysis: null,
        virtualUnits: 1,
      }),
    });
    const body = await response.json().catch(() => ({})) as { id?: string; code?: string; error?: string };
    if (response.ok && body.id) return { ok: true, id: body.id };
    return { ok: false, code: body.code ?? "PUBLISH_FAILED", message: body.error ?? "The pick could not be saved. Try again." };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: "The network did not respond. Try again." };
  }
}

/** Fire a GA4 event when gtag is present; never throws. */
export function trackEvent(name: string, params: Record<string, string | number | boolean> = {}): void {
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    gtag?.("event", name, params);
  } catch {
    /* Analytics must never break the product. */
  }
}
