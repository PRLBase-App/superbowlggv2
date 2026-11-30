import { indexNowKey } from "@sbgg/seo";

export const dynamic = "force-dynamic";

/** IndexNow key verification file (referenced as keyLocation in every submission). */
export function GET() {
  const key = indexNowKey();
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
