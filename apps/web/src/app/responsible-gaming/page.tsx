import type { Metadata } from "next";

export const metadata: Metadata = { title: "Responsible Gaming", description: "Responsible gaming resources and our policy." };

export default function ResponsibleGamingPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="font-display text-3xl font-bold text-brand-text">Responsible Gaming</h1>
      <div className="space-y-4 text-sm leading-relaxed text-brand-muted">
        <p>
          Superbowl.gg is a sports prediction community. We do not take bets, run a sportsbook, or process real-money wagers.
          All coins on the platform are virtual and cannot be withdrawn for cash.
        </p>
        <p>
          Some partner offers link to licensed sportsbook operators. If you choose to visit them, please do so responsibly:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Only gamble with money you can afford to lose.</li>
          <li>Set deposit and time limits before you start.</li>
          <li>Never chase losses.</li>
          <li>Gambling is strictly 21+ in the US and 18+ elsewhere where legal.</li>
          <li>If gambling stops being fun, take a break.</li>
        </ul>
        <h2 className="font-display text-xl font-semibold text-brand-text">Prediction markets</h2>
        <p>
          Some game pages show prices from third-party prediction markets such as Polymarket. Where a provider permits it, eligible adults
          can connect their own wallet and place orders with that provider directly. Superbowl.gg never holds your funds or keys, every order
          is signed in your own wallet, and positions can lose their full value.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Trading is only offered where the provider allows it. Your location is checked on every quote and order; restricted regions (for Polymarket currently including the United States and several European countries) cannot open positions.</li>
          <li>You must be at least 21 years old and legally eligible where you are.</li>
          <li>The app caps each order at $25 and shows fees, price limits and the maximum loss before you sign.</li>
          <li>Free Pick&apos;em with virtual units is always available as an alternative and never costs money.</li>
        </ul>
        <p>
          If you or someone you know has a gambling problem, help is available 24/7:
          <br />
          <strong className="text-brand-text">National Problem Gambling Helpline (US): 1-800-GAMBLER</strong>
          <br />
          <a className="text-brand-primary hover:underline" href="https://www.ncpgambling.org" target="_blank" rel="noopener noreferrer">ncpgambling.org</a>
        </p>
        <p>Never use phrases like &quot;guaranteed win&quot; — nobody can guarantee sports outcomes.</p>
      </div>
    </div>
  );
}
