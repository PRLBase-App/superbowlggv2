"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType } from "react";
import {
  Activity,
  BarChart3,
  BookOpenText,
  CandlestickChart,
  ChevronDown,
  ChevronUp,
  Coins,
  ExternalLink,
  FileText,
  Gift,
  Handshake,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  SearchCheck,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  WandSparkles,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  exact?: boolean;
  icon: ComponentType<{ className?: string }>;
  badge?: string;
};

type NavGroup = {
  heading: string;
  items: NavItem[];
};

export function AdminShell({
  operatorEmail,
  operatorRole,
  activeOffersCount,
  enabledFlagsCount,
  ordersCount = 0,
  children,
}: {
  operatorEmail: string;
  operatorRole: string;
  activeOffersCount: number;
  enabledFlagsCount: number;
  ordersCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const groups: NavGroup[] = [
    {
      heading: "Overview",
      items: [
        { href: "/admin", label: "Dashboard", exact: true, icon: LayoutDashboard },
        { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
      ],
    },
    {
      heading: "Monetization",
      items: [
        {
          href: "/admin/trading",
          label: "Trading & Bets",
          icon: CandlestickChart,
          badge: ordersCount > 0 ? String(ordersCount) : undefined,
        },
        {
          href: "/admin/affiliate",
          label: "Affiliate & US Partners",
          icon: Handshake,
          badge: activeOffersCount > 0 ? String(activeOffersCount) : undefined,
        },
        { href: "/admin/marketplace", label: "Rewards Store", icon: Gift },
        { href: "/admin/ads", label: "Advertising", icon: Megaphone },
      ],
    },
    {
      heading: "Sports & Community",
      items: [
        { href: "/admin/games", label: "Games & Sync", icon: Trophy },
        { href: "/admin/predictions", label: "Predictions", icon: WandSparkles },
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/gamification", label: "Gamification", icon: Coins },
      ],
    },
    {
      heading: "Content & SEO",
      items: [
        { href: "/admin/articles", label: "Articles", icon: BookOpenText },
        { href: "/admin/seo", label: "SEO Research", icon: SearchCheck },
        { href: "/admin/content", label: "Content Pages", icon: FileText },
      ],
    },
    {
      heading: "System",
      items: [
        {
          href: "/admin/settings",
          label: "Settings & Flags",
          icon: Settings,
          badge: enabledFlagsCount > 0 ? `${enabledFlagsCount} on` : undefined,
        },
        { href: "/admin/audit-log", label: "Audit Log", icon: ScrollText },
      ],
    },
  ];

  const isCurrent = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const activeItem = groups.flatMap((g) => g.items).find(isCurrent) ?? groups[0]!.items[0]!;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
      <aside className="rounded-2xl border border-brand-border bg-brand-surface shadow-sm lg:sticky lg:top-24">
        {/* Operator Identity Header */}
        <div className="flex items-center justify-between gap-3 rounded-t-2xl bg-brand-nav px-4 py-3.5 text-white">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#65b7ff]" aria-hidden="true" />
              <span className="font-display text-sm font-bold uppercase tracking-wider">Admin Console</span>
            </div>
            <p className="mt-0.5 truncate text-xs text-white/65" title={operatorEmail}>
              {operatorEmail}
            </p>
          </div>
          <span className="shrink-0 rounded-md bg-white/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#ffd36a]">
            {operatorRole === "SUPER_ADMIN" ? "Super" : "Admin"}
          </span>
        </div>

        {/* Mobile disclosure trigger */}
        <div className="border-b border-brand-border p-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="admin-nav-groups"
            className="flex min-h-11 w-full items-center justify-between rounded-xl border border-brand-border bg-brand-surface2 px-3.5 py-2 text-sm font-semibold text-brand-text"
          >
            <span className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              <span>{activeItem.label}</span>
            </span>
            {mobileOpen ? <ChevronUp className="h-4 w-4 text-brand-muted" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 text-brand-muted" aria-hidden="true" />}
          </button>
        </div>

        {/* Single semantic navigation landmark across mobile & desktop */}
        <nav
          id="admin-nav-groups"
          aria-label="Admin navigation"
          className={`${mobileOpen ? "block" : "hidden"} space-y-4 p-3 lg:block`}
        >
          {groups.map((group) => (
            <div key={group.heading}>
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-muted">
                {group.heading}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const current = isCurrent(item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={current ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={`flex min-h-10 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm transition ${
                          current
                            ? "border-l-2 border-brand-primary bg-brand-primary/10 font-semibold text-brand-primary"
                            : "text-brand-muted hover:bg-brand-surface2 hover:text-brand-text"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className={`h-4 w-4 shrink-0 ${current ? "text-brand-primary" : "text-brand-muted"}`} aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge ? (
                          <span className="shrink-0 rounded-full bg-brand-surface2 px-2 py-0.5 text-[11px] font-semibold text-brand-text ring-1 ring-brand-border">
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="border-t border-brand-border pt-3">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-10 items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-brand-muted hover:bg-brand-surface2 hover:text-brand-primary"
            >
              <span>Open live site</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </nav>
      </aside>

      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}
