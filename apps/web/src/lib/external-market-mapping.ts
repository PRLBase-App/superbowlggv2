export function validMarketIdentity(provider: string, marketId: string, destination: string | null): boolean {
  if (provider === "POLYMARKET" && !/^\d{10,100}$/.test(marketId)) return false;
  if (provider === "DFLOW" && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(marketId)) return false;
  if (provider !== "POLYMARKET" && provider !== "DFLOW") return false;
  if (!destination) return true;
  try {
    const url = new URL(destination);
    if (url.protocol !== "https:") return false;
    return provider === "POLYMARKET"
      ? (url.hostname === "polymarket.com" || url.hostname.endsWith(".polymarket.com"))
      : (url.hostname === "dflow.net" || url.hostname.endsWith(".dflow.net"));
  } catch { return false; }
}
