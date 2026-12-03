/** Pure math helpers for NFL odds conversion, vig removal and prediction-market comparison. */

export interface ConvertedOdds {
  american: number;
  decimal: number;
  fractional: string;
  impliedProbability: number; // 0..1
  predictionCents: number; // 1..99 (may be decimal for precision)
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function decimalToFractional(decimal: number): string {
  if (!Number.isFinite(decimal) || decimal <= 1) return "—";
  const net = decimal - 1;
  let bestNum = Math.round(net);
  let bestDen = 1;
  let bestErr = Math.abs(net - bestNum);
  for (let den = 1; den <= 20; den++) {
    const num = Math.max(1, Math.round(net * den));
    const err = Math.abs(net - num / den);
    if (err < bestErr - 1e-9) {
      bestErr = err;
      bestNum = num;
      bestDen = den;
      if (err < 1e-6) break;
    }
  }
  const div = gcd(bestNum, bestDen);
  return `${bestNum / div}/${bestDen / div}`;
}

export function americanToDecimal(american: number): number | null {
  if (!Number.isFinite(american) || (american > -100 && american < 100)) return null;
  return american > 0 ? 1 + american / 100 : 1 + 100 / Math.abs(american);
}

export function decimalToAmerican(decimal: number): number | null {
  if (!Number.isFinite(decimal) || decimal <= 1) return null;
  if (decimal >= 2) return Math.round((decimal - 1) * 100);
  return Math.round(-100 / (decimal - 1));
}

export function probabilityToDecimal(prob: number): number | null {
  if (!Number.isFinite(prob) || prob <= 0 || prob >= 1) return null;
  return 1 / prob;
}

export function fromDecimal(decimal: number): ConvertedOdds | null {
  if (!Number.isFinite(decimal) || decimal <= 1 || decimal > 1000) return null;
  const american = decimalToAmerican(decimal);
  if (american === null) return null;
  const impliedProbability = 1 / decimal;
  return {
    american,
    decimal: Math.round(decimal * 1000) / 1000,
    fractional: decimalToFractional(decimal),
    impliedProbability,
    predictionCents: Math.round(impliedProbability * 1000) / 10,
  };
}

export function fromAmerican(american: number): ConvertedOdds | null {
  const dec = americanToDecimal(american);
  return dec === null ? null : fromDecimal(dec);
}

export function fromCents(cents: number): ConvertedOdds | null {
  if (!Number.isFinite(cents) || cents <= 0 || cents >= 100) return null;
  const dec = probabilityToDecimal(cents / 100);
  return dec === null ? null : fromDecimal(dec);
}

export function formatAmerican(american: number): string {
  return american > 0 ? `+${Math.round(american)}` : `${Math.round(american)}`;
}

export function calculatePayout(stake: number, decimal: number): { totalReturn: number; profit: number } | null {
  if (!Number.isFinite(stake) || stake <= 0 || !Number.isFinite(decimal) || decimal <= 1) return null;
  const totalReturn = Math.round(stake * decimal * 100) / 100;
  const profit = Math.round((totalReturn - stake) * 100) / 100;
  return { totalReturn, profit };
}

export interface NoVigResult {
  sideAImplied: number;
  sideBImplied: number;
  overround: number; // e.g. 1.0476
  holdPercent: number; // e.g. 4.55 (%)
  sideAFairProb: number;
  sideBFairProb: number;
  sideAFairAmerican: number;
  sideBFairAmerican: number;
}

/** Remove sportsbook vig from a two-way American-odds market. */
export function removeVig(americanA: number, americanB: number): NoVigResult | null {
  const decA = americanToDecimal(americanA);
  const decB = americanToDecimal(americanB);
  if (decA === null || decB === null) return null;
  const sideAImplied = 1 / decA;
  const sideBImplied = 1 / decB;
  const overround = sideAImplied + sideBImplied;
  if (overround <= 0) return null;
  const sideAFairProb = sideAImplied / overround;
  const sideBFairProb = sideBImplied / overround;
  const sideAFairAmerican = decimalToAmerican(1 / sideAFairProb);
  const sideBFairAmerican = decimalToAmerican(1 / sideBFairProb);
  if (sideAFairAmerican === null || sideBFairAmerican === null) return null;
  // Standard hold = (overround - 1) / overround * 100
  const holdPercent = Math.round(((overround - 1) / overround) * 10000) / 100;
  return {
    sideAImplied,
    sideBImplied,
    overround: Math.round(overround * 10000) / 10000,
    holdPercent,
    sideAFairProb,
    sideBFairProb,
    sideAFairAmerican,
    sideBFairAmerican,
  };
}

export interface MarketEdgeResult {
  sportsbookImplied: number; // 0..1
  marketImplied: number; // 0..1
  edgePercentagePoints: number; // positive = prediction market is cheaper than sportsbook implied prob
  predictionMarketAmerican: number;
}

/** Compare a sportsbook American price against a prediction-market cent price (1..99). */
export function compareMarketVsBook(sportsbookAmerican: number, marketCents: number): MarketEdgeResult | null {
  const dec = americanToDecimal(sportsbookAmerican);
  const market = fromCents(marketCents);
  if (dec === null || !market) return null;
  const sportsbookImplied = 1 / dec;
  const marketImplied = marketCents / 100;
  return {
    sportsbookImplied,
    marketImplied,
    edgePercentagePoints: Math.round((sportsbookImplied - marketImplied) * 1000) / 10,
    predictionMarketAmerican: market.american,
  };
}
