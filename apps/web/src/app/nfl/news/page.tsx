import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { EmptyState } from "@/components/ui";
import { NewsCard } from "@/components/news-card";
import { getNews, getNewsCount } from "@/lib/data";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("nw.metaTitle", { day: easternDay(new Date(), locale) }), t("nw.metaTitleSuffix")],
    description: t("nw.metaDescription"),
    canonical: "/nfl/news",
    locale,
  });
}

export const revalidate = 300;
const PAGE_SIZE = 12;

export default async function NflNewsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams;
  const { t } = await getI18n();
  const requestedPage = Number(params.page ?? 1);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100) : 1;
  const [items, total] = await Promise.all([getNews(PAGE_SIZE, (page - 1) * PAGE_SIZE), getNewsCount()]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("nw.breadcrumb") }]} />
      <SeoHubShell title={t("nw.title")} description={t("nw.description")}>
        {items.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => <NewsCard key={item.id} item={item} />)}</div> : <EmptyState title={t("nw.emptyTitle")} body={t("nw.emptyBody")} />}

        {totalPages > 1 ? <nav aria-label={t("nw.pagesLabel")} className="flex items-center justify-center gap-3">
          {page > 1 ? <Link href={page === 2 ? "/nfl/news" : `/nfl/news?page=${page - 1}`} className="btn-secondary">{t("nw.newer")}</Link> : null}
          <span className="text-sm text-brand-muted">{t("nw.pageOf", { page, total: totalPages })}</span>
          {page < totalPages ? <Link href={`/nfl/news?page=${page + 1}`} className="btn-secondary">{t("nw.older")}</Link> : null}
        </nav> : null}

        <section className="grid gap-6 rounded-2xl border border-brand-border bg-brand-surface p-6 lg:grid-cols-2">
          <div><h2 className="font-display text-2xl font-semibold normal-case text-brand-text">{t("nw.sec1Title")}</h2><p className="mt-3 text-sm leading-7 text-brand-muted">{t("nw.sec1Body")}</p></div>
          <div><h2 className="font-display text-2xl font-semibold normal-case text-brand-text">{t("nw.sec2Title")}</h2><p className="mt-3 text-sm leading-7 text-brand-muted">{t("nw.sec2Body")}</p></div>
        </section>

        <p className="text-center text-xs text-brand-muted">{t("nw.credit")}</p>
      </SeoHubShell>
    </>
  );
}
