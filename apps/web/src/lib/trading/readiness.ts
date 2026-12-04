import { providerGeoAllows } from "./policy";

export type ServerAvailability = {
  status: "ALLOWED" | "RESTRICTED" | "UNKNOWN";
  source: "https://polymarket.com/api/geoblock";
  observedAt: string;
};

let observation: ServerAvailability | null = null;
let pending: Promise<ServerAvailability> | null = null;

/** Public diagnostics only. Quote and submit still perform their own uncached check. */
export async function polymarketServerAvailability(): Promise<ServerAvailability> {
  if (observation && Date.now() - Date.parse(observation.observedAt) < 30_000) return observation;
  if (pending) return pending;
  pending = (async () => {
    const source = "https://polymarket.com/api/geoblock" as const;
    const observedAt = new Date().toISOString();
    try {
      const response = await fetch(source, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
      const raw: unknown = response.ok ? await response.json() : null;
      const restricted = raw && typeof raw === "object" && "blocked" in raw && raw.blocked === true;
      const status = providerGeoAllows(raw) ? "ALLOWED" : restricted ? "RESTRICTED" : "UNKNOWN";
      if (status === "UNKNOWN") {
        console.warn("[trading] polymarket geoblock observation unknown", { httpStatus: response.status });
      }
      observation = { source, observedAt, status };
    } catch (error) {
      const cause = error && typeof error === "object" && "cause" in error ? (error as { cause?: { code?: unknown } }).cause : undefined;
      console.warn("[trading] polymarket geoblock fetch failed", {
        name: error instanceof Error ? error.name : "unknown",
        code: typeof cause?.code === "string" ? cause.code : undefined,
      });
      observation = { source, observedAt, status: "UNKNOWN" };
    }
    return observation;
  })();
  try { return await pending; } finally { pending = null; }
}
