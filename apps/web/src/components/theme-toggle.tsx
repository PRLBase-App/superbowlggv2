"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/client";
import { Moon, Sun } from "lucide-react";

export const THEME_STORAGE_KEY = "sbgg.theme";

/**
 * Runs before first paint (inlined in <head>) so cached, anonymous HTML still renders in the visitor's theme.
 * Signed-in users get their saved preference from the server (data-theme-user) and are not overridden.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;if(d.hasAttribute("data-theme-user"))return;var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="LIGHT"||t==="DARK"||t==="SYSTEM")d.setAttribute("data-theme",t);}catch(e){}})();`;

function isDark(theme: string | undefined): boolean {
  if (theme === "DARK") return true;
  if (theme === "SYSTEM") return window.matchMedia("(prefers-color-scheme: dark)").matches;
  return false;
}

/** Re-render when <html data-theme> or the OS colour scheme changes. */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => { observer.disconnect(); media.removeEventListener("change", onChange); };
}

/** One-tap light/dark switch for every visitor; signed-in users also persist it to their account. */
export function ThemeToggle({ authenticated, className = "" }: { authenticated: boolean; className?: string }) {
  const { t } = useI18n();
  // null on the server; the real theme is read from <html data-theme> after hydration.
  const dark = useSyncExternalStore(subscribe, () => isDark(document.documentElement.dataset.theme), () => null);

  function toggle() {
    const next = dark ? "LIGHT" : "DARK";
    const root = document.documentElement;
    root.dataset.theme = next;
    root.removeAttribute("data-theme-user");
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* private mode */ }
    if (authenticated) {
      void fetch("/api/settings/theme", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: next }) }).catch(() => undefined);
    }
  }

  const label = dark ? t("ui.theme.light") : t("ui.theme.dark");
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className={`flex h-11 w-11 items-center justify-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white ${className}`}>
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
