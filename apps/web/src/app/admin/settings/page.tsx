import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { SettingsEditor } from "@/components/settings-editor";
import { AdminTableActions } from "@/components/admin-table-actions";
import { AdminPageHeader } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Settings" };

export const revalidate = 15;

function flagCategory(key: string): "Trading & Wallets" | "Monetization & Affiliates" | "Live Sports & Editorial" | "Platform" {
  if (key.startsWith("trading.") || key.startsWith("wallet.") || key.startsWith("markets.")) return "Trading & Wallets";
  if (key.startsWith("affiliate") || key.startsWith("ads.") || key.startsWith("marketplace.")) return "Monetization & Affiliates";
  if (key.startsWith("live.") || key.startsWith("editorial.") || key.startsWith("news.")) return "Live Sports & Editorial";
  return "Platform";
}

export default async function AdminSettingsPage() {
  const [flags, settings] = await Promise.all([
    prisma.featureFlag.findMany({ orderBy: { key: "asc" } }),
    prisma.appSetting.findMany({ orderBy: { key: "asc" } }),
  ]);

  const groups = ["Monetization & Affiliates", "Trading & Wallets", "Live Sports & Editorial", "Platform"] as const;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="System Control"
        title="Settings & Feature Flags"
        description="Toggle runtime feature gates and update platform settings without redeploying. Super-admin role required for feature flags."
      />

      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-brand-text">Feature flags ({flags.filter((f) => f.enabled).length}/{flags.length} enabled)</h2>
        {flags.length === 0 ? (
          <p className="text-sm text-brand-muted">No feature flags configured.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {groups.map((group) => {
              const items = flags.filter((f) => flagCategory(f.key) === group);
              if (!items.length) return null;
              return (
                <div key={group} className="card space-y-2.5 !p-4">
                  <h3 className="font-display text-sm font-bold uppercase tracking-wider text-brand-primary">{group}</h3>
                  <div className="divide-y divide-brand-border">
                    {items.map((f) => (
                      <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${f.enabled ? "bg-brand-success" : "bg-brand-muted/40"}`} aria-hidden="true" />
                            <span className="truncate font-mono text-xs font-semibold text-brand-text">{f.key}</span>
                          </div>
                          {f.description ? <p className="mt-0.5 pl-4 text-xs text-brand-muted">{f.description}</p> : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge tone={f.enabled ? "green" : "slate"}>{f.enabled ? "On" : "Off"}</Badge>
                          <AdminTableActions
                            actions={[{
                              label: f.enabled ? "Disable" : "Enable",
                              action: "featureFlag.set",
                              payload: { key: f.key, enabled: !f.enabled },
                              confirm: f.key.startsWith("trading.") && !f.enabled ? `Enable ${f.key} in production?` : undefined,
                            }]}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-brand-text">Application settings</h2>
        <SettingsEditor settings={settings.map(({ key, value, group }) => ({ key, value, group }))} />
      </section>
    </div>
  );
}
