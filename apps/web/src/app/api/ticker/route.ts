import { NextResponse } from "next/server";
import { getTickerItems } from "@/lib/ticker";

export const dynamic = "force-dynamic";

/** Public, non-personalised ticker feed. Short shared cache; the browser polls it. */
export async function GET() {
  try {
    const items = await getTickerItems();
    return NextResponse.json({ items, observedAt: new Date().toISOString() }, { headers: { "Cache-Control": "public, max-age=10, s-maxage=15, stale-while-revalidate=30" } });
  } catch {
    return NextResponse.json({ items: [], observedAt: new Date().toISOString() }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
