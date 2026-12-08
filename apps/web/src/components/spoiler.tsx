import type { ReactNode } from "react";
import { watchabilityStars } from "@sbgg/core";

/**
 * Spoiler-free mode (SBGG+). The root layout sets `<html data-spoiler-free>` for members who turned it on; CSS then
 * covers everything marked here until the reader reveals that game (stored in localStorage, see SpoilerGuard). The
 * markup is the same for everyone, so pages stay cacheable and no score is fetched differently.
 */

export const REVEALED_STORAGE_KEY = "sbgg.revealed";
/** Reveals expire after two weeks. */
export const REVEAL_TTL_MS = 14 * 86_400_000;
/** Game ids and synthetic ids ("scores-2026-14") only; anything else is ignored before it reaches CSS. */
export const SPOILER_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** CSS that uncovers one id; `ID` is replaced with a validated id. */
export const REVEAL_RULE =
  'html[data-spoiler-free] .spoiler[data-spoiler="ID"]::after{display:none}' +
  'html[data-spoiler-free] .spoiler[data-spoiler="ID"]{cursor:auto}' +
  'html[data-spoiler-free] .spoiler[data-spoiler="ID"]>.spoiler-value{visibility:visible}' +
  'html[data-spoiler-free] .spoiler-block[data-spoiler="ID"]>.spoiler-content{display:block}' +
  'html[data-spoiler-free] .spoiler-block[data-spoiler="ID"]>.spoiler-cover{display:none}';

/** Runs in <head> before paint: uncovers games revealed earlier so they do not flash covered. */
export const SPOILER_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;if(!d.hasAttribute("data-spoiler-free"))return;var r=JSON.parse(localStorage.getItem(${JSON.stringify(REVEALED_STORAGE_KEY)})||"{}"),n=Date.now(),c="",k;for(k in r){if(${SPOILER_ID}.test(k)&&n-r[k]<${REVEAL_TTL_MS})c+=${JSON.stringify(REVEAL_RULE)}.split("ID").join(k);}if(!c)return;var s=document.createElement("style");s.id="sbgg-revealed";s.textContent=c;document.head.appendChild(s);}catch(e){}})();`;

/** Inline result (a score, a W/L, a market price during a game): covered in spoiler-free mode, tap to reveal. */
export function Spoiler({ id, children, className = "" }: { id: string; children: ReactNode; className?: string }) {
  return (
    <span className={`spoiler ${className}`} data-spoiler={id}>
      <span className="spoiler-value">{children}</span>
    </span>
  );
}

/** A whole section (plays, box score, recap): replaced by a reveal button in spoiler-free mode. */
export function SpoilerBlock({ id, title, reveal, children, when = true, className = "", contentClassName = "" }: {
  id: string;
  title: string;
  reveal: string;
  children: ReactNode;
  /** Only wrap when there is a result to hide (live or final); otherwise render the children as they are. */
  when?: boolean;
  className?: string;
  contentClassName?: string;
}) {
  if (!when) return <>{children}</>;
  return (
    <div className={`spoiler-block ${className}`} data-spoiler={id}>
      <div className="spoiler-cover card flex-col items-center gap-3 py-8 text-center">
        <p className="text-sm text-brand-muted">{title}</p>
        <button type="button" className="btn-secondary">{reveal}</button>
      </div>
      <div className={`spoiler-content ${contentClassName}`}>{children}</div>
    </div>
  );
}

/** "Worth watching" rating for a finished game, shown only in spoiler-free mode (it never says who won). */
export function WatchRating({ value, label, className = "" }: { value: number | null | undefined; label: string; className?: string }) {
  if (!value) return null;
  return (
    <span className={`spoiler-only items-center gap-1 text-xs font-semibold text-brand-gold ${className}`} title={label}>
      <span aria-hidden>{watchabilityStars(value)}</span>
      <span>{label}</span>
    </span>
  );
}
