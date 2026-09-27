/** A missing observation is different from a measured zero. */
export function sumObserved(values: readonly (number | null | undefined)[]): number | null {
  if (!values.length || values.some((value) => value == null || !Number.isFinite(value))) return null;
  return (values as number[]).reduce((sum, value) => sum + value, 0);
}

export type DataContext = {
  season: number;
  phase: "REGULAR" | "PRE" | "POST";
  source: string | null;
  sourceUpdatedAt: string | null;
  fetchedAt: string | null;
  coverage: "available" | "partial" | "unavailable" | "stale";
};

export function observedStat(value: number | null | undefined, decimals?: number): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return decimals == null ? value.toLocaleString("en-US") : value.toFixed(decimals);
}
