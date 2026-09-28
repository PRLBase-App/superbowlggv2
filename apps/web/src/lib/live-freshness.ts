export function liveFreshness(status: string, updatedAt: Date | null, now = new Date()): "Live" | "Delayed" | "Updates temporarily unavailable" | "Final" | "Scheduled" {
  if (status === "FINAL") return "Final";
  if (status !== "LIVE") return "Scheduled";
  const age = updatedAt ? now.getTime() - updatedAt.getTime() : Infinity;
  if (age < 0 || age >= 10 * 60_000) return "Updates temporarily unavailable";
  if (age >= 2 * 60_000) return "Delayed";
  return "Live";
}
