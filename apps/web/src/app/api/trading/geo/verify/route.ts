import { verifyGeoProbe } from "@/lib/trading/geo-probe";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return verifyGeoProbe(request);
}
