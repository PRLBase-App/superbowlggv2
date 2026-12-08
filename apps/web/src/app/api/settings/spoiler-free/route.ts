import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { setSpoilerFree } from "@/lib/spoiler";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ on: z.boolean() });

/** Spoiler-free mode on or off (SBGG+). Also applies to the member's Telegram alerts. Turning it off is always allowed. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", code: "INVALID_REQUEST" }, { status: 400 });
  const { on } = parsed.data;
  const userId = session.user.id;
  if (on && !(await loadPlusStatus(userId)).active) return NextResponse.json({ error: "Spoiler-free mode comes with SBGG+", code: "PLUS_REQUIRED" }, { status: 402 });
  await setSpoilerFree(userId, on);
  return NextResponse.json({ ok: true, on });
}
