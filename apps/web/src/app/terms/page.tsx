import type { Metadata } from "next";
import Link from "@/components/link";

export const metadata: Metadata = { title: "Terms of Service", description: "Superbowl.gg terms of service." };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 text-sm leading-relaxed text-brand-muted">
      <h1 className="font-display text-3xl font-bold text-brand-text">Terms of Service</h1>
      <p><strong className="text-brand-text">Last updated:</strong> {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
      <p>Superbowl.gg is a community platform for American football predictions, analytics and entertainment. It is not a sportsbook and does not accept real-money wagers.</p>
      <p>Coins are virtual currency with no cash value and cannot be withdrawn. Rewards Store offers are listed only by Superbowl.gg or verified partners; users cannot sell offers. Redemptions are fulfilled by third-party partners, and promo codes are passed through as provided.</p>
      <p>You are responsible for the accuracy of your account information. Prediction history is permanent and cannot be deleted except for legitimate administrative voids.</p>
      <p>You must not: abuse the platform, create multiple accounts to game referrals, post harmful content, or use the service where prohibited by local law.</p>
      <p>Superbowl.gg may suspend accounts that violate these terms. Questions: {process.env.EMAIL_FROM ?? "support@superbowl.gg"}.</p>

      <section id="plus" className="scroll-mt-24 space-y-3 pt-4">
        <h2 className="font-display text-xl font-bold text-brand-text">SBGG+ membership</h2>
        <p><strong className="text-brand-text">What it is.</strong> SBGG+ is an optional paid membership that unlocks features and tools on Superbowl.gg. It is not a wager, a deposit or a stored balance, and it does not change any odds, predictions or coins. Features are released over time; the <Link href="/plus" className="underline">SBGG+ page</Link> shows which are live and when the others are planned. Members get every SBGG+ feature at no extra cost as it goes live.</p>
        <p><strong className="text-brand-text">Plans and prices.</strong> Annual: US$29.99, charged when you join and then once a year until you cancel. Lifetime: US$99.99, charged once, with no renewals; it stays on your account for as long as Superbowl.gg offers SBGG+. Sales tax or VAT may be added at checkout depending on where you live. Payments are processed by Stripe or PayPal; we never see or store your full card details. If we change the annual price, we tell you by email at least 30 days before your next renewal, and you can cancel before it applies.</p>
        <p><strong className="text-brand-text">Renewal and cancellation.</strong> The annual plan renews automatically. You can switch off renewal at any time in Settings → Membership (or in your PayPal account for PayPal payments). Your membership then stays active until the end of the year you paid for and is not charged again.</p>
        <p><strong className="text-brand-text">14-day refund and right of withdrawal.</strong> SBGG+ starts immediately when you pay. You may still cancel any payment, including an annual renewal, within 14 days and receive a full refund by emailing support@superbowl.gg; no reason is needed. This covers the statutory right of withdrawal for consumers in the EU and UK. If a feature listed as coming on the SBGG+ page is not released, you can ask for a full refund of your current payment. After 14 days, payments are not refundable except where the law requires it.</p>
        <p><strong className="text-brand-text">Pools.</strong> Pools on Superbowl.gg are for entertainment. Superbowl.gg never collects, holds or pays out entry fees, stakes or prizes; any payment tracker is only a list kept by the organizer. Organizers and members are responsible for following the laws where they live.</p>
        <p><strong className="text-brand-text">Widget license.</strong> Members can show Superbowl.gg widgets without our branding, in their own color, on up to three domains (with their subdomains) that they run or publish on. The license is for those sites only: do not resell, sublicense or share it, and do not use the widgets to suggest that we endorse your site. Data in widgets is provided as is and may be delayed or unavailable. When the membership ends, widgets keep working with the standard Superbowl.gg branding.</p>
        <p><strong className="text-brand-text">Ending a membership.</strong> If we suspend an account for breaking these terms, the membership ends without a refund. If we stop offering SBGG+, we refund annual members for the unused part of their paid year.</p>
      </section>
    </div>
  );
}
