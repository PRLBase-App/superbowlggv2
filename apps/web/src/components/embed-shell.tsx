import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import type { EmbedTheme } from "@/lib/embed";

export function EmbedFrame({
  theme,
  title,
  badge,
  live = false,
  href,
  ctaLabel = "Full view on Superbowl.gg",
  children,
}: {
  theme: EmbedTheme;
  title: string;
  badge?: string;
  live?: boolean;
  href: string;
  ctaLabel?: string;
  children: ReactNode;
}) {
  const fullHref = href.startsWith("http") ? href : `https://superbowl.gg${href}`;
  return (
    <div
      data-theme={theme === "dark" ? "DARK" : "LIGHT"}
      className="flex min-h-screen flex-col justify-between rounded-2xl border border-brand-border bg-brand-surface text-brand-text shadow-sm"
    >
      <div>
        <header className="flex items-center justify-between gap-2 border-b border-brand-border bg-brand-surface2 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {live ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-danger/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-danger">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-danger" aria-hidden="true" />
                Live
              </span>
            ) : badge ? (
              <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                {badge}
              </span>
            ) : null}
            <h1 className="truncate font-display text-sm font-bold tracking-tight text-brand-text">
              {title}
            </h1>
          </div>
          <a
            href="https://superbowl.gg"
            target="_blank"
            rel="noopener"
            className="shrink-0 text-[11px] font-black tracking-tight text-brand-text hover:text-brand-primary"
          >
            superbowl<span className="text-brand-primary">.gg</span>
          </a>
        </header>
        <div className="p-3">{children}</div>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-brand-border bg-brand-surface2/70 px-3.5 py-2 text-[11px] text-brand-muted">
        <span>Auto-updated NFL data</span>
        <a
          href={fullHref}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
        >
          <span>{ctaLabel}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
