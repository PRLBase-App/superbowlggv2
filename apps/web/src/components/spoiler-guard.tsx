"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { trackEvent } from "@/lib/pick-store";
import { REVEAL_RULE, REVEAL_TTL_MS, REVEALED_STORAGE_KEY, SPOILER_ID } from "@/components/spoiler";

function readRevealed(): Record<string, number> {
  try {
    const raw = JSON.parse(window.localStorage.getItem(REVEALED_STORAGE_KEY) ?? "{}") as Record<string, unknown>;
    const now = Date.now();
    const out: Record<string, number> = {};
    for (const [id, at] of Object.entries(raw)) if (SPOILER_ID.test(id) && typeof at === "number" && now - at < REVEAL_TTL_MS) out[id] = at;
    return out;
  } catch {
    return {};
  }
}

/** Writes the CSS that uncovers every revealed id (the boot script does the same before paint). */
function applyRevealed(revealed: Record<string, number>) {
  let style = document.getElementById("sbgg-revealed");
  if (!style) {
    style = document.createElement("style");
    style.id = "sbgg-revealed";
    document.head.appendChild(style);
  }
  style.textContent = Object.keys(revealed).map((id) => REVEAL_RULE.split("ID").join(id)).join("");
}

function reveal(id: string) {
  const revealed = { ...readRevealed(), [id]: Date.now() };
  try {
    window.localStorage.setItem(REVEALED_STORAGE_KEY, JSON.stringify(revealed));
  } catch {
    // Private mode: reveal for this page view only.
  }
  applyRevealed(revealed);
  trackEvent("spoiler_reveal", {});
}

/** Tap a covered score or section to reveal that game. Mounted once by the root layout. */
export function SpoilerGuard() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!document.documentElement.hasAttribute("data-spoiler-free")) return;
      const hit = (event.target as Element | null)?.closest?.(".spoiler, .spoiler-cover");
      const id = hit?.closest("[data-spoiler]")?.getAttribute("data-spoiler");
      if (!id || !SPOILER_ID.test(id) || readRevealed()[id]) return;
      // Covered scores often sit inside links: reveal instead of navigating.
      event.preventDefault();
      event.stopPropagation();
      reveal(id);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}

function subscribeSpoilerMode(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-spoiler-free"] });
  return () => observer.disconnect();
}

/**
 * Saves spoiler-free mode (account and Telegram alerts) and applies it to the open page right away. The state is
 * the `<html data-spoiler-free>` attribute itself, so the header switch and the settings row always agree.
 */
function useSpoilerSwitch(initial: boolean) {
  const on = useSyncExternalStore(subscribeSpoilerMode, () => document.documentElement.hasAttribute("data-spoiler-free"), () => initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const next = !on;
    setBusy(true);
    try {
      const response = await fetch("/api/settings/spoiler-free", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: next }) });
      if (response.ok) {
        if (next) {
          document.documentElement.setAttribute("data-spoiler-free", "");
          applyRevealed(readRevealed());
        } else document.documentElement.removeAttribute("data-spoiler-free");
        trackEvent("spoiler_toggle", { on: next });
      }
    } catch {
      // Keep the current state.
    }
    setBusy(false);
  }

  return { on, busy, toggle };
}

/** Header switch for SBGG+ members. */
export function SpoilerToggle({ initial }: { initial: boolean }) {
  const { t } = useI18n();
  const { on, busy, toggle } = useSpoilerSwitch(initial);
  const label = on ? t("ui.spoiler.turnOff") : t("ui.spoiler.turnOn");
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`flex h-11 w-11 items-center justify-center rounded-lg transition hover:bg-white/10 ${on ? "text-[#ffd36a]" : "text-white/65 hover:text-white"}`}
    >
      {on ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
    </button>
  );
}

/** Settings page row: the same switch with an explanation, or the SBGG+ pitch for everyone else. */
export function SpoilerSetting({ initial, plus, salesOpen }: { initial: boolean; plus: boolean; salesOpen: boolean }) {
  const { t } = useI18n();
  const { on, busy, toggle } = useSpoilerSwitch(initial && plus);
  return (
    <section className="card space-y-2">
      <label className={`flex items-start gap-3 ${plus ? "cursor-pointer" : "opacity-70"}`}>
        <input type="checkbox" className="mt-1.5" checked={on} disabled={!plus || busy} onChange={toggle} />
        <span>
          <span className="font-display text-xl font-bold text-brand-text">{t("ui.spoiler.settingTitle")}</span>
          {!plus ? <span className="ml-2 rounded bg-amber-400 px-1.5 py-0.5 align-middle text-[10px] font-black uppercase text-slate-950">SBGG+</span> : null}
          <span className="block text-sm text-brand-muted">{t("ui.spoiler.settingBody")}</span>
        </span>
      </label>
      {!plus && salesOpen ? <a href="/plus" className="text-sm font-semibold text-brand-gold underline">{t("ui.spoiler.settingPlus")}</a> : null}
    </section>
  );
}
