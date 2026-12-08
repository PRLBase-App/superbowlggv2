import { NextResponse } from "next/server";
import { z } from "zod";
import { ALERT_LOCALES } from "@sbgg/core";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { createTelegramLink } from "@/lib/alerts";

const bodySchema = z.object({ locale: z.enum(ALERT_LOCALES).default("en"), teamId: z.string().max(40).nullish() });

/** One-time t.me link that connects the signed-in account to @sbggbot. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", code: "INVALID_REQUEST" }, { status: 400 });
  const url = await createTelegramLink({ userId: session.user.id, locale: parsed.data.locale, suggestedTeamId: parsed.data.teamId });
  if (!url) return NextResponse.json({ error: "Telegram alerts are not available yet", code: "NOT_CONFIGURED" }, { status: 503 });
  return NextResponse.json({ url });
}
