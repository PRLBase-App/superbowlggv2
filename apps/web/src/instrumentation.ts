export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { installTradingEgress } = await import("./lib/trading/egress");
    if (installTradingEgress()) console.info("[trading] Polymarket egress proxy enabled");
  }
}
