import Link from "@/components/link";
import type { ReactNode } from "react";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-brand-border pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-primary">{eyebrow}</p>
        ) : null}
        <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-brand-text sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-brand-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function AdminStatCard({
  label,
  value,
  sub,
  href,
  icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  sub?: string;
  href?: string;
  icon?: ReactNode;
  tone?: "default" | "primary" | "success" | "gold" | "danger";
}) {
  const valueTone =
    tone === "primary"
      ? "text-brand-primary"
      : tone === "success"
        ? "text-brand-success"
        : tone === "gold"
          ? "text-brand-gold"
          : tone === "danger"
            ? "text-brand-danger"
            : "text-brand-text";

  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-brand-muted">{label}</p>
        <p className={`scoreboard-num mt-1.5 text-2xl font-bold sm:text-3xl ${valueTone}`}>
          {typeof value === "number" ? value.toLocaleString("en-US") : value}
        </p>
        {sub ? <p className="mt-1 truncate text-xs text-brand-muted">{sub}</p> : null}
      </div>
      {icon ? (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-surface2 text-brand-primary ring-1 ring-brand-border">
          {icon}
        </span>
      ) : null}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="card card-hover block !p-4">
        {content}
      </Link>
    );
  }
  return <div className="card !p-4">{content}</div>;
}

export function AdminTableWrap({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={label}
      className="max-w-full overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-xs"
    >
      {children}
    </div>
  );
}
