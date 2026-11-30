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
      const response = await fetch(source, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7_000) });
      const raw: unknown = response.ok ? await response.json() : null;
      const restricted = raw && typeof raw === "object" && "blocked" in raw && raw.blocked === true;
      observation = { source, observedAt, status: providerGeoAllows(raw) ? "ALLOWED" : restricted ? "RESTRICTED" : "UNKNOWN" };
    } catch {
      observation = { source, observedAt, status: "UNKNOWN" };
    }
    return observation;
  })();
  try { return await pending; } finally { pending = null; }
}
