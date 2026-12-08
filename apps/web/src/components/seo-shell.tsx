import Link from "@/components/link";
import { getI18n } from "@/i18n/server";

/** Shared layout for SEO content hubs. */
export async function SeoHubShell({ title, description, children, links }: { title: string; description: string; children: React.ReactNode; links?: { href: string; label: string }[] }) {
  const { t } = await getI18n();
  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="card yardlines relative overflow-hidden">
        <h1 className="font-display text-2xl font-bold text-brand-text sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-brand-muted sm:text-base">{description}</p>
        {links?.length ? (
          // One swipeable row on phones so the page's answer and calls to action stay above the fold.
          <nav className="scrollbar-subtle -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible" aria-label={t("common.sectionNav")}>
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="tab shrink-0 whitespace-nowrap bg-brand-surface2 ring-1 ring-brand-border hover:border-brand-primary/60">
                {l.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>
      {children}
    </div>
  );
}

/** Breadcrumb nav for SEO. */
export async function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  const { t, href } = await getI18n();
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: `https://superbowl.gg${href(item.href)}` } : {}),
    })),
  };
  return (
    <nav aria-label={t("common.breadcrumb")} className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-brand-muted">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }} />
      {items.map((it, i) => (
        <span key={it.label} className="flex items-center gap-1.5">
          {it.href ? (
            <Link href={it.href} className="hover:text-brand-primary">{it.label}</Link>
          ) : (
            <span className="text-brand-text">{it.label}</span>
          )}
          {i < items.length - 1 ? <span aria-hidden>/</span> : null}
        </span>
      ))}
    </nav>
  );
}
