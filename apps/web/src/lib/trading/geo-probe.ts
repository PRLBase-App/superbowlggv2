import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { trustedGeo } from "./policy";

export const GEO_PROBE_PATH = "/api/trading/geo/verify";
export const GEO_PROBE_BODY = '{"probe":"geo"}';

const result = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Operator-only, read-only infrastructure probe. Never returns IP/country/signatures or calls a provider/database. */
export async function verifyGeoProbe(request: Request, now = Date.now()) {
  const secret = process.env.TRADING_RECONCILIATION_SECRET;
  const timestamp = request.headers.get("x-trading-timestamp") || "";
  const signature = request.headers.get("x-trading-probe-signature") || "";
  const key = request.headers.get("idempotency-key") || "";
  let origin: string;
  try { origin = new URL(process.env.APP_URL || "").origin; }
  catch { return result({ error: "Unauthorized" }, 401); }
  if (request.method !== "POST" || new URL(request.url).pathname !== GEO_PROBE_PATH || request.headers.get("origin") !== origin ||
      !secret || secret.length < 32 || !/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 30_000 ||
      !/^[a-f0-9]{64}$/.test(signature) || !/^[A-Za-z0-9_-]{16,100}$/.test(key)) return result({ error: "Unauthorized" }, 401);
  const message = `POST\n${GEO_PROBE_PATH}\n${key}\n${timestamp}\n${createHash("sha256").update(GEO_PROBE_BODY).digest("hex")}`;
  const expected = createHmac("sha256", secret).update(message).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return result({ error: "Unauthorized" }, 401);
  if (!request.headers.get("content-type")?.startsWith("application/json") || Number(request.headers.get("content-length") || 0) > 128) return result({ error: "Invalid probe request" }, 400);
  const reader = request.body?.getReader();
  if (!reader) return result({ error: "Invalid probe request" }, 400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 128) { await reader.cancel(); return result({ error: "Invalid probe request" }, 400); }
      chunks.push(value);
    }
  } catch { return result({ error: "Invalid probe request" }, 400); }
  if (Buffer.concat(chunks).toString("utf8") !== GEO_PROBE_BODY) return result({ error: "Invalid probe request" }, 400);
  const geo = trustedGeo(request, process.env.TRADING_GEO_HMAC_KEY, now);
  if (!geo) return result({ error: "Verified edge location unavailable" }, 403);
  return result({ verified: true, observedAt: new Date(now).toISOString(), scope: "Location signature verification only; no user eligibility, KYC or trading action." }, 200);
}
