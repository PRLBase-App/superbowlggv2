import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { SettingsEditor } from "@/components/settings-editor";
import { AdminPageHeader } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Gamification" };

export const revalidate = 15;

export default async function AdminGamificationPage() {
  const settings = await prisma.appSetting.findMany({ where: { group: "gamification" }, orderBy: { key: "asc" } });
  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Community & Retention"
        title="Gamification"
        description="XP and coin reward multipliers — changes apply immediately without deployment."
      />
      <SettingsEditor settings={settings.map((s) => ({ key: s.key, value: s.value, group: s.group }))} />
    </div>
  );
}
